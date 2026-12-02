//! The live input: each tick pulls a block from the source, applies the
//! gain (clipping at full scale as a converter does), feeds the meter,
//! the rolling waveform's columns and the spectrum.

use std::collections::VecDeque;

use super::dsp::{fft, meter::Meter};
use super::source::{InputSource, Tone, Voice};

pub const RATE: u32 = 16_000;
/// Samples per rolling-waveform column, and how many columns it keeps
/// (3 seconds).
const COLUMN: usize = 40;
pub const HISTORY: usize = 1_200;
const FFT_SIZE: usize = 1_024;
pub const BANDS: usize = 32;
/// The spectrum's frequency span, in Hz.
const LOW_HZ: f32 = 60.0;
const HIGH_HZ: f32 = 7_900.0;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SourceKind {
    Voice,
    Tone,
}

impl SourceKind {
    fn make(self) -> Box<dyn InputSource> {
        match self {
            SourceKind::Voice => Box::new(Voice::new(RATE)),
            SourceKind::Tone => Box::new(Tone::new(RATE)),
        }
    }
}

pub struct Live {
    source: Box<dyn InputSource>,
    pub running: bool,
    pub gain_db: f32,
    pub meter: Meter,
    /// Min and max of each column, oldest first.
    pub columns: VecDeque<(f32, f32)>,
    window: VecDeque<f32>,
    pub bands: Vec<f32>,
    block: Vec<f32>,
}

impl Live {
    pub fn new(kind: SourceKind) -> Self {
        Self::with_source(kind.make())
    }

    /// Any source: the seam a microphone plugs into.
    pub fn with_source(source: Box<dyn InputSource>) -> Self {
        Self {
            source,
            running: true,
            gain_db: 0.0,
            meter: Meter::default(),
            columns: VecDeque::with_capacity(HISTORY),
            window: VecDeque::with_capacity(FFT_SIZE),
            bands: vec![0.0; BANDS],
            block: Vec::new(),
        }
    }

    pub fn set_source(&mut self, kind: SourceKind) {
        self.source = kind.make();
    }

    /// Any other source in place of the current one (the microphone).
    pub fn set_input(&mut self, source: Box<dyn InputSource>) {
        self.source = source;
    }

    /// One tick of `ms`.
    pub fn tick(&mut self, ms: u64) {
        if !self.running {
            return;
        }
        let frames = (self.source.sample_rate() as u64 * ms / 1000) as usize;
        self.block.clear();
        self.source.pull(frames, &mut self.block);
        let gain = 10_f32.powf(self.gain_db / 20.0);
        for s in &mut self.block {
            *s = (*s * gain).clamp(-1.0, 1.0);
        }
        self.meter.feed(&self.block, ms as f32);
        for chunk in self.block.chunks(COLUMN) {
            let lo = chunk.iter().copied().fold(0.0_f32, f32::min);
            let hi = chunk.iter().copied().fold(0.0_f32, f32::max);
            self.columns.push_back((lo, hi));
        }
        while self.columns.len() > HISTORY {
            self.columns.pop_front();
        }
        self.window.extend(self.block.iter().copied());
        while self.window.len() > FFT_SIZE {
            self.window.pop_front();
        }
        if self.window.len() == FFT_SIZE {
            let samples: Vec<f32> = self.window.iter().copied().collect();
            let mags = fft::magnitudes(&samples);
            self.bands = fft::bands(
                &mags,
                self.source.sample_rate() as f32,
                BANDS,
                LOW_HZ,
                HIGH_HZ,
            );
        }
    }

    /// The centre of each band, in Hz, for the spectrum's axis.
    pub fn band_hz(band: usize) -> f32 {
        let ratio = (HIGH_HZ / LOW_HZ).powf(1.0 / BANDS as f32);
        LOW_HZ * ratio.powf(band as f32 + 0.5)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_tick_fills_the_history_and_the_spectrum() {
        let mut live = Live::new(SourceKind::Tone);
        for _ in 0..4 {
            live.tick(50);
        }
        assert_eq!(live.columns.len(), 4 * 800 / COLUMN);
        let top = (0..BANDS).max_by(|&a, &b| live.bands[a].total_cmp(&live.bands[b]));
        let hz = Live::band_hz(top.unwrap_or(0));
        assert!(
            (300.0..600.0).contains(&hz),
            "the 440 Hz tone peaks near it: {hz}"
        );
    }

    #[test]
    fn gain_scales_the_level_and_too_much_clips() {
        let mut live = Live::new(SourceKind::Tone);
        live.tick(50);
        let quiet = live.meter.peak_db;
        live.gain_db = 6.0;
        live.tick(50);
        assert!((live.meter.peak_db - quiet - 6.0).abs() < 0.5);
        assert!(!live.meter.clipped);
        live.gain_db = 18.0;
        live.tick(50);
        assert!(live.meter.clipped);
    }

    #[test]
    fn stopped_input_holds_still_and_history_is_bounded() {
        let mut live = Live::new(SourceKind::Voice);
        for _ in 0..100 {
            live.tick(50);
        }
        assert_eq!(live.columns.len(), HISTORY);
        live.running = false;
        let before = live.meter;
        live.tick(50);
        assert_eq!(live.meter, before);
    }
}
