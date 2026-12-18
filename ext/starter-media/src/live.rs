//! The live input: a voice, a tone or the microphone, read block by block into
//! the level meter, the rolling waveform columns and the spectrum bands.

use std::collections::VecDeque;

use nsh_core::prelude::*;

use crate::dsp::{fft, meter::Meter};
use crate::source::{Tone, Voice};

const RATE: u32 = 16_000;
const COLUMN: usize = 40;
const HISTORY: usize = 1_200;
const FFT_SIZE: usize = 1_024;
const BANDS: usize = 32;
const LOW_HZ: f32 = 60.0;
const HIGH_HZ: f32 = 7_900.0;
const MAX_BUFFERED: usize = RATE as usize / 2;

/// Where the live input reads its sound from.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, PropEnum)]
pub enum SourceKind {
    /// A synthetic voice with pauses.
    #[default]
    Voice,
    /// A 440 Hz tone.
    Tone,
    /// The microphone, as queued by `Live.push`.
    Mic,
}

/// One column of the rolling waveform: its lowest and highest sample, from -1 to 1.
#[derive(Clone, Copy, Debug, Default, PartialEq, JsObject)]
pub struct Span {
    /// The lowest sample of the column.
    pub min: f32,
    /// The highest sample of the column.
    pub max: f32,
}

/// The live input: the sound of its source, read block by block.
#[class]
pub struct Live {
    kind: SourceKind,
    voice: Voice,
    tone: Tone,
    mic: VecDeque<f32>,
    running: bool,
    gain_db: f32,
    meter: Meter,
    history: VecDeque<(f32, f32)>,
    window: VecDeque<f32>,
    spectrum: Vec<f32>,
    block: Vec<f32>,
}

impl Live {
    fn fresh(kind: SourceKind) -> Self {
        Self {
            kind,
            voice: Voice::new(RATE),
            tone: Tone::new(RATE),
            mic: VecDeque::new(),
            running: true,
            gain_db: 0.0,
            meter: Meter::default(),
            history: VecDeque::with_capacity(HISTORY),
            window: VecDeque::with_capacity(FFT_SIZE),
            spectrum: vec![0.0; BANDS],
            block: Vec::new(),
        }
    }
}

#[cfg(test)]
fn band_hz(band: usize) -> f32 {
    let ratio = (HIGH_HZ / LOW_HZ).powf(1.0 / BANDS as f32);
    LOW_HZ * ratio.powf(band as f32 + 0.5)
}

#[cfg(test)]
fn readings(live: &Live) -> (f32, f32, f32, bool) {
    (
        live.meter.rms_db(),
        live.meter.peak_db(),
        live.meter.held_db(),
        live.meter.clipped(),
    )
}

#[class]
impl Live {
    /// A running live input reading `kind`, at 0 dB gain.
    pub fn new(kind: SourceKind) -> Self {
        Self::fresh(kind)
    }

    /// Switches the source; the voice and the tone start again.
    pub fn set_source(&mut self, kind: SourceKind) {
        self.kind = kind;
        self.voice = Voice::new(RATE);
        self.tone = Tone::new(RATE);
    }

    /// Queues microphone samples: PCM16 `data` at `sample_rate` Hz with
    /// `channels` interleaved channels. The first channel is kept and stepped
    /// down to 16 kHz; at most half a second is kept.
    pub fn push(&mut self, data: Vec<i16>, sample_rate: u32, channels: u32) {
        let channels = channels.max(1) as usize;
        let step = sample_rate.max(1) as f32 / RATE as f32;
        let frames = data.len() / channels;
        let mut at = 0.0_f32;
        while (at as usize) < frames {
            self.mic
                .push_back(f32::from(data[at as usize * channels]) / 32_768.0);
            at += step;
        }
        let over = self.mic.len().saturating_sub(MAX_BUFFERED);
        self.mic.drain(..over);
    }

    /// Reads `ms` milliseconds from the source, applies the gain, and updates the
    /// meter, the waveform history and the spectrum bands.
    pub fn tick(&mut self, ms: f32) {
        if !self.running {
            return;
        }
        let frames = (RATE as f32 * ms / 1000.0) as usize;
        self.block.clear();
        match self.kind {
            SourceKind::Voice => self.voice.pull(frames, &mut self.block),
            SourceKind::Tone => self.tone.pull(frames, &mut self.block),
            SourceKind::Mic => self.block.extend(self.mic.drain(..)),
        }
        let gain = 10_f32.powf(self.gain_db / 20.0);
        for s in &mut self.block {
            *s = (*s * gain).clamp(-1.0, 1.0);
        }
        self.meter.feed_slice(&self.block, ms);
        for chunk in self.block.chunks(COLUMN) {
            let lo = chunk.iter().copied().fold(0.0_f32, f32::min);
            let hi = chunk.iter().copied().fold(0.0_f32, f32::max);
            self.history.push_back((lo, hi));
        }
        while self.history.len() > HISTORY {
            self.history.pop_front();
        }
        self.window.extend(self.block.iter().copied());
        while self.window.len() > FFT_SIZE {
            self.window.pop_front();
        }
        if self.window.len() == FFT_SIZE {
            let samples: Vec<f32> = self.window.iter().copied().collect();
            let mags = fft::magnitudes(&samples);
            self.spectrum = fft::bands(&mags, RATE as f32, BANDS, LOW_HZ, HIGH_HZ);
        }
    }

    /// Whether `tick` reads the source.
    #[getter]
    pub fn running(&self) -> bool {
        self.running
    }

    /// Stops or resumes reading the source.
    #[setter]
    pub fn set_running(&mut self, running: bool) {
        self.running = running;
    }

    /// The gain in dB applied to each block.
    #[getter]
    pub fn gain_db(&self) -> f32 {
        self.gain_db
    }

    /// Sets the gain in dB applied to each block.
    #[setter]
    pub fn set_gain_db(&mut self, db: f32) {
        self.gain_db = db;
    }

    /// The RMS level of the last block in dBFS.
    #[getter]
    pub fn rms_db(&self) -> f32 {
        self.meter.rms_db()
    }

    /// The peak of the last block in dBFS.
    #[getter]
    pub fn peak_db(&self) -> f32 {
        self.meter.peak_db()
    }

    /// The held peak in dBFS: it holds a second, then falls at 20 dB/s.
    #[getter]
    pub fn held_db(&self) -> f32 {
        self.meter.held_db()
    }

    /// Whether a block reached full scale since `resetClip`.
    #[getter]
    pub fn clipped(&self) -> bool {
        self.meter.clipped()
    }

    /// Forgets the clip.
    pub fn reset_clip(&mut self) {
        self.meter.reset_clip();
    }

    /// The last 1200 waveform columns of 40 samples each, oldest first.
    #[getter]
    pub fn columns(&self) -> Vec<Span> {
        self.history
            .iter()
            .map(|&(min, max)| Span { min, max })
            .collect()
    }

    /// The loudness of the 32 spectrum bands of the last 1024 samples, each from 0 to 1.
    #[getter]
    pub fn bands(&self) -> Vec<f32> {
        self.spectrum.clone()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_tick_fills_the_history_and_the_spectrum() {
        let mut live = Live::new(SourceKind::Tone);
        for _ in 0..4 {
            live.tick(50.0);
        }
        assert_eq!(live.history.len(), 4 * 800 / COLUMN);
        let top = (0..BANDS).max_by(|&a, &b| live.spectrum[a].total_cmp(&live.spectrum[b]));
        let hz = band_hz(top.unwrap_or(0));
        assert!(
            (300.0..600.0).contains(&hz),
            "the 440 Hz tone peaks near it: {hz}"
        );
    }

    #[test]
    fn gain_scales_the_level_and_too_much_clips() {
        let mut live = Live::new(SourceKind::Tone);
        live.tick(50.0);
        let quiet = live.meter.peak_db();
        live.set_gain_db(6.0);
        live.tick(50.0);
        assert!((live.meter.peak_db() - quiet - 6.0).abs() < 0.5);
        assert!(!live.meter.clipped());
        live.set_gain_db(18.0);
        live.tick(50.0);
        assert!(live.meter.clipped());
    }

    #[test]
    fn stopped_input_holds_still_and_history_is_bounded() {
        let mut live = Live::new(SourceKind::Voice);
        for _ in 0..100 {
            live.tick(50.0);
        }
        assert_eq!(live.history.len(), HISTORY);
        live.set_running(false);
        let before = readings(&live);
        live.tick(50.0);
        assert_eq!(readings(&live), before);
    }

    #[test]
    fn the_first_channel_is_kept_and_scaled() {
        let mut live = Live::new(SourceKind::Mic);
        live.push(vec![16_384, -1, -16_384, -1], RATE, 2);
        assert_eq!(live.mic.iter().copied().collect::<Vec<f32>>(), [0.5, -0.5]);
    }

    #[test]
    fn a_faster_device_is_stepped_down_and_the_buffer_is_capped() {
        let mut live = Live::new(SourceKind::Mic);
        live.push(vec![0; 3_200], 2 * RATE, 1);
        assert_eq!(live.mic.len(), 1_600);
        live.push(vec![0; RATE as usize], RATE, 1);
        assert_eq!(live.mic.len(), MAX_BUFFERED);
    }
}
