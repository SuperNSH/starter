//! The level meter: RMS and peak in dBFS, the peak held then falling, and
//! the clip flag.

use nsh_core::prelude::*;

/// The level of silence, in dBFS.
pub const SILENCE_DB: f32 = -60.0;
const HOLD_MS: f32 = 1_000.0;
const FALL_DB_PER_S: f32 = 20.0;
const CLIP: f32 = 0.999;

/// A level from 0 to 1 as dBFS, `-60` for silence.
pub fn to_db(level: f32) -> f32 {
    (20.0 * level.max(1e-6).log10()).max(SILENCE_DB)
}

/// A level meter fed block by block: the RMS and peak of the last block,
/// the peak held for a second then falling at 20 dB/s, and a clip flag
/// that latches until `resetClip`.
#[class]
pub struct Meter {
    rms_db: f32,
    peak_db: f32,
    held_db: f32,
    held_for_ms: f32,
    clipped: bool,
}

impl Default for Meter {
    fn default() -> Self {
        Self {
            rms_db: SILENCE_DB,
            peak_db: SILENCE_DB,
            held_db: SILENCE_DB,
            held_for_ms: 0.0,
            clipped: false,
        }
    }
}

#[class]
impl Meter {
    /// A silent meter.
    pub fn new() -> Self {
        Self::default()
    }

    /// Feeds a block of samples in -1 to 1 that lasted `ms`.
    pub fn feed(&mut self, block: Vec<f32>, ms: f32) {
        self.feed_slice(&block, ms);
    }

    /// The RMS level of the last block in dBFS, `-60` for silence.
    #[getter]
    pub fn rms_db(&self) -> f32 {
        self.rms_db
    }

    /// The peak of the last block in dBFS, `-60` for silence.
    #[getter]
    pub fn peak_db(&self) -> f32 {
        self.peak_db
    }

    /// The loudest peak of the last second in dBFS, falling at 20 dB/s
    /// after a hold of a second.
    #[getter]
    pub fn held_db(&self) -> f32 {
        self.held_db
    }

    /// Whether a block reached full scale since `resetClip`.
    #[getter]
    pub fn clipped(&self) -> bool {
        self.clipped
    }

    /// Forgets the clip.
    pub fn reset_clip(&mut self) {
        self.clipped = false;
    }
}

impl Meter {
    pub(crate) fn feed_slice(&mut self, block: &[f32], ms: f32) {
        let peak = block.iter().fold(0.0_f32, |m, s| m.max(s.abs()));
        let sum_sq: f32 = block.iter().map(|s| s * s).sum();
        let rms = (sum_sq / block.len().max(1) as f32).sqrt();
        self.rms_db = to_db(rms);
        self.peak_db = to_db(peak);
        self.clipped |= peak >= CLIP;
        if self.peak_db >= self.held_db {
            self.held_db = self.peak_db;
            self.held_for_ms = 0.0;
        } else {
            self.held_for_ms += ms;
            let falling = (self.held_for_ms - HOLD_MS).max(0.0).min(ms);
            self.held_db = (self.held_db - FALL_DB_PER_S * falling / 1000.0).max(self.peak_db);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn levels_read_in_dbfs() {
        let mut m = Meter::default();
        m.feed_slice(&[0.5, -0.5, 0.5, -0.5], 50.0);
        assert!((m.peak_db - -6.02).abs() < 0.01);
        assert!((m.rms_db - -6.02).abs() < 0.01);
        m.feed_slice(&[0.0; 8], 50.0);
        assert_eq!(m.rms_db, SILENCE_DB);
    }

    #[test]
    fn the_peak_holds_then_falls() {
        let mut m = Meter::default();
        m.feed_slice(&[1.0 / 2.0], 50.0);
        let top = m.held_db;
        for _ in 0..19 {
            m.feed_slice(&[0.01], 50.0);
        }
        assert_eq!(m.held_db, top, "held for a second");
        for _ in 0..10 {
            m.feed_slice(&[0.01], 50.0);
        }
        assert!((m.held_db - (top - 9.0)).abs() < 0.01, "{}", m.held_db);
    }

    #[test]
    fn a_clip_latches_until_reset() {
        let mut m = Meter::default();
        m.feed_slice(&[0.2, 1.0], 50.0);
        m.feed_slice(&[0.1], 50.0);
        assert!(m.clipped);
        m.reset_clip();
        assert!(!m.clipped);
    }
}
