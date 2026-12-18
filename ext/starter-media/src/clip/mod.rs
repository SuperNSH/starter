//! A decoded clip: mono samples at a rate, with the pyramid that draws its waveform.

pub(crate) mod decode;

use nsh_core::prelude::*;

use crate::dsp::pyramid::{Pyramid, Summary};

const BUCKET: usize = 64;

/// One column of a waveform: the lowest and highest sample and the RMS of its span.
#[derive(Clone, Copy, Debug, Default, PartialEq, JsObject)]
pub struct Column {
    /// The lowest sample of the span, from -1 to 1; 0 for an empty span.
    pub min: f32,
    /// The highest sample of the span, from -1 to 1; 0 for an empty span.
    pub max: f32,
    /// The RMS of the span, from 0 to 1.
    pub rms: f32,
    /// The number of samples in the span.
    pub count: u32,
}

impl From<Summary> for Column {
    fn from(s: Summary) -> Self {
        if s.count == 0 {
            return Self::default();
        }
        Self {
            min: s.min,
            max: s.max,
            rms: s.rms(),
            count: s.count,
        }
    }
}

/// A decoded clip: mono samples at `rate` Hz, and the summaries that draw its waveform.
#[class]
pub struct Clip {
    rate: u32,
    channels: u32,
    pyramid: Pyramid,
}

impl Clip {
    pub(crate) fn from_samples(samples: Vec<f32>, rate: u32, channels: u32) -> Self {
        Self {
            rate,
            channels,
            pyramid: Pyramid::new(samples, BUCKET),
        }
    }
}

fn decode_error(e: decode::DecodeError) -> JsError {
    use decode::DecodeError::*;
    let (code, message) = match e {
        NotAudio => ("NOT_AUDIO", "not an audio file".to_owned()),
        NoTrack => ("NO_TRACK", "no audio track".to_owned()),
        Codec(d) => ("CODEC", format!("codec: {d}")),
        Stopped(d) => ("STOPPED", format!("decoding stopped: {d}")),
        TooLong => (
            "TOO_LONG",
            format!("longer than {} seconds", decode::MAX_SECONDS),
        ),
        Empty => ("EMPTY", "no samples".to_owned()),
    };
    JsError::Error(message).with_code(code)
}

#[class]
impl Clip {
    /// Decodes an audio file and mixes it to mono; `name` gives the format by
    /// its extension. Longer than 600 seconds is refused.
    pub fn decode(name: String, bytes: Vec<u8>) -> Result<Self, JsError> {
        let d = decode::decode(&name, bytes).map_err(decode_error)?;
        Ok(Self::from_samples(d.samples, d.rate, d.channels as u32))
    }

    /// The sample rate in Hz.
    #[getter]
    pub fn rate(&self) -> u32 {
        self.rate
    }

    /// The channel count of the file, before the mix to mono.
    #[getter]
    pub fn channels(&self) -> u32 {
        self.channels
    }

    /// The number of mono samples.
    #[getter]
    pub fn length(&self) -> usize {
        self.pyramid.samples().len()
    }

    /// The length in seconds.
    #[getter]
    pub fn seconds(&self) -> f64 {
        self.pyramid.samples().len() as f64 / f64::from(self.rate.max(1))
    }

    /// The summaries of `count` columns across the samples from `from` to `to`,
    /// for drawing a waveform.
    pub fn columns(&self, from: f64, to: f64, count: usize) -> Vec<Column> {
        self.pyramid
            .columns(from, to, count)
            .into_iter()
            .map(Column::from)
            .collect()
    }

    /// The summary of the samples from `from` up to `to`.
    pub fn summary(&self, from: usize, to: usize) -> Column {
        Column::from(self.pyramid.summary(from, to))
    }

    /// The samples from `from` to `to` seconds as a 16-bit mono WAV file.
    pub fn wav(&self, from: f64, to: f64) -> Vec<u8> {
        let rate = f64::from(self.rate);
        let len = self.pyramid.samples().len();
        let a = ((from * rate).max(0.0) as usize).min(len);
        let b = ((to * rate).max(0.0) as usize).min(len).max(a);
        decode::wav(&self.pyramid.samples()[a..b], self.rate)
    }
}
