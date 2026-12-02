//! Opened audio files: WAV, FLAC, MP3 and Ogg Vorbis decoded by
//! `symphonia` (pure Rust, so the same on every target) into mono samples
//! the pyramid draws, and mono samples back into WAV pieces the speaker
//! loads.

use std::io::Cursor;

use rust_i18n::t;

use symphonia::core::{
    audio::SampleBuffer,
    codecs::{CODEC_TYPE_NULL, DecoderOptions},
    errors::Error,
    formats::FormatOptions,
    io::MediaSourceStream,
    meta::MetadataOptions,
    probe::Hint,
};

/// The longest file decoded: the waveform keeps every sample in memory.
pub const MAX_SECONDS: u32 = 600;

/// A decoded file, mixed down to one channel.
#[derive(Clone, Debug, PartialEq)]
pub struct Decoded {
    pub rate: u32,
    pub channels: usize,
    pub samples: Vec<f32>,
}

impl Decoded {
    pub fn seconds(&self) -> f64 {
        self.samples.len() as f64 / f64::from(self.rate.max(1))
    }
}

/// Why a file did not decode.
#[derive(Clone, Debug, PartialEq)]
pub enum DecodeError {
    /// No reader took it.
    NotAudio,
    /// It holds no audio track.
    NoTrack,
    /// Its codec has no decoder here (the decoder's words).
    Codec(String),
    /// Decoding failed part way (the decoder's words).
    Stopped(String),
    /// It runs past [`MAX_SECONDS`].
    TooLong,
    /// It decoded to nothing.
    Empty,
}

impl DecodeError {
    /// The reason in the app's language; the decoder's own words stay as
    /// it gives them. Tracked.
    pub fn text(&self) -> String {
        crate::store::locale::app_locale();
        match self {
            Self::NotAudio => t!("audio.decode.not_audio").to_string(),
            Self::NoTrack => t!("audio.decode.no_track").to_string(),
            Self::Codec(e) => t!("audio.decode.codec", error = e).to_string(),
            Self::Stopped(e) => t!("audio.decode.stopped", error = e).to_string(),
            Self::TooLong => t!("audio.decode.too_long", minutes = MAX_SECONDS / 60).to_string(),
            Self::Empty => t!("audio.decode.empty").to_string(),
        }
    }
}

/// Decodes `bytes`, its format told by its content and `name`'s extension.
pub fn decode(name: &str, bytes: Vec<u8>) -> Result<Decoded, DecodeError> {
    let mut hint = Hint::new();
    if let Some((_, ext)) = name.rsplit_once('.') {
        hint.with_extension(&ext.to_ascii_lowercase());
    }
    let stream = MediaSourceStream::new(Box::new(Cursor::new(bytes)), Default::default());
    let probed = symphonia::default::get_probe()
        .format(
            &hint,
            stream,
            &FormatOptions::default(),
            &MetadataOptions::default(),
        )
        .map_err(|_| DecodeError::NotAudio)?;
    let mut format = probed.format;
    let track = format
        .tracks()
        .iter()
        .find(|t| t.codec_params.codec != CODEC_TYPE_NULL)
        .ok_or(DecodeError::NoTrack)?;
    let (track_id, mut rate) = (track.id, track.codec_params.sample_rate.unwrap_or(0));
    let mut decoder = symphonia::default::get_codecs()
        .make(&track.codec_params, &DecoderOptions::default())
        .map_err(|e| DecodeError::Codec(e.to_string()))?;
    let (mut samples, mut channels) = (Vec::new(), 1);
    loop {
        let packet = match format.next_packet() {
            Ok(packet) => packet,
            // The stream's end reads as an unexpected end of its bytes.
            Err(Error::IoError(e)) if e.kind() == std::io::ErrorKind::UnexpectedEof => break,
            Err(Error::ResetRequired) => break,
            Err(e) => return Err(DecodeError::Stopped(e.to_string())),
        };
        if packet.track_id() != track_id {
            continue;
        }
        let buffer = match decoder.decode(&packet) {
            Ok(buffer) => buffer,
            // A damaged packet is skipped, as players do.
            Err(Error::DecodeError(_)) => continue,
            Err(e) => return Err(DecodeError::Stopped(e.to_string())),
        };
        let spec = *buffer.spec();
        rate = spec.rate;
        channels = spec.channels.count().max(1);
        let mut interleaved = SampleBuffer::<f32>::new(buffer.capacity() as u64, spec);
        interleaved.copy_interleaved_ref(buffer);
        samples.extend(
            interleaved
                .samples()
                .chunks(channels)
                .map(|frame| frame.iter().sum::<f32>() / channels as f32),
        );
        if samples.len() as u64 > u64::from(MAX_SECONDS) * u64::from(rate) {
            return Err(DecodeError::TooLong);
        }
    }
    if samples.is_empty() || rate == 0 {
        return Err(DecodeError::Empty);
    }
    Ok(Decoded {
        rate,
        channels,
        samples,
    })
}

/// `samples` (-1..1) as a mono 16-bit PCM WAV file at `rate`.
pub fn wav(samples: &[f32], rate: u32) -> Vec<u8> {
    let data = (samples.len() * 2) as u32;
    let mut out = Vec::with_capacity(44 + data as usize);
    for chunk in [
        &b"RIFF"[..],
        &(36 + data).to_le_bytes(),
        b"WAVEfmt ",
        &16_u32.to_le_bytes(),
        &1_u16.to_le_bytes(),
        &1_u16.to_le_bytes(),
        &rate.to_le_bytes(),
        &(rate * 2).to_le_bytes(),
        &2_u16.to_le_bytes(),
        &16_u16.to_le_bytes(),
        b"data",
        &data.to_le_bytes(),
    ] {
        out.extend_from_slice(chunk);
    }
    for s in samples {
        let v = (s.clamp(-1.0, 1.0) * f32::from(i16::MAX)).round() as i16;
        out.extend_from_slice(&v.to_le_bytes());
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A stereo 16-bit WAV: the left channel `left`, the right silent.
    fn stereo(left: &[f32], rate: u32) -> Vec<u8> {
        let mono = wav(left, rate);
        let mut out = mono[..44].to_vec();
        let data = (left.len() * 4) as u32;
        out[4..8].copy_from_slice(&(36 + data).to_le_bytes());
        out[22..24].copy_from_slice(&2_u16.to_le_bytes());
        out[28..32].copy_from_slice(&(rate * 4).to_le_bytes());
        out[32..34].copy_from_slice(&4_u16.to_le_bytes());
        out[40..44].copy_from_slice(&data.to_le_bytes());
        for frame in mono[44..].chunks(2) {
            out.extend_from_slice(frame);
            out.extend_from_slice(&[0, 0]);
        }
        out
    }

    #[test]
    fn a_wav_decodes_to_its_samples() {
        let tone: Vec<f32> = (0..800).map(|n| (n as f32 * 0.05).sin() * 0.5).collect();
        let decoded = decode("tone.wav", wav(&tone, 8_000)).expect("decodes");
        assert_eq!((decoded.rate, decoded.channels), (8_000, 1));
        assert_eq!(decoded.samples.len(), 800);
        assert!((decoded.seconds() - 0.1).abs() < 1e-9);
        let worst = tone
            .iter()
            .zip(&decoded.samples)
            .map(|(a, b)| (a - b).abs())
            .fold(0.0, f32::max);
        assert!(worst < 1e-3, "{worst}");
    }

    #[test]
    fn stereo_mixes_down_to_one_channel() {
        let decoded = decode("s.wav", stereo(&[0.5; 400], 16_000)).expect("decodes");
        assert_eq!((decoded.channels, decoded.samples.len()), (2, 400));
        assert!(decoded.samples.iter().all(|s| (s - 0.25).abs() < 1e-3));
    }

    #[test]
    fn what_is_not_audio_says_so() {
        assert_eq!(
            decode("notes.txt", b"hello".to_vec()).unwrap_err(),
            DecodeError::NotAudio
        );
        assert_eq!(
            decode("empty.wav", wav(&[], 8_000)).unwrap_err(),
            DecodeError::Empty
        );
    }
}
