//! A level meter: RMS and peak of each block in dBFS, a peak hold that
//! waits then falls, and a clip latch that stays lit until reset.

/// Silence, as the meter shows it.
pub const SILENCE_DB: f32 = -60.0;
/// How long the held peak waits before it falls, and how fast it falls.
const HOLD_MS: f32 = 1_000.0;
const FALL_DB_PER_S: f32 = 20.0;
/// A sample at or past this magnitude clipped.
const CLIP: f32 = 0.999;

pub fn to_db(level: f32) -> f32 {
    (20.0 * level.max(1e-6).log10()).max(SILENCE_DB)
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Meter {
    pub rms_db: f32,
    pub peak_db: f32,
    pub held_db: f32,
    held_for_ms: f32,
    pub clipped: bool,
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

impl Meter {
    /// Takes in one block that lasted `ms`.
    pub fn feed(&mut self, block: &[f32], ms: f32) {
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

    pub fn reset_clip(&mut self) {
        self.clipped = false;
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn levels_read_in_dbfs() {
        let mut m = Meter::default();
        m.feed(&[0.5, -0.5, 0.5, -0.5], 50.0);
        assert!((m.peak_db - -6.02).abs() < 0.01);
        assert!((m.rms_db - -6.02).abs() < 0.01);
        m.feed(&[0.0; 8], 50.0);
        assert_eq!(m.rms_db, SILENCE_DB);
    }

    #[test]
    fn the_peak_holds_then_falls() {
        let mut m = Meter::default();
        m.feed(&[1.0 / 2.0], 50.0);
        let top = m.held_db;
        for _ in 0..19 {
            m.feed(&[0.01], 50.0);
        }
        assert_eq!(m.held_db, top, "held for a second");
        for _ in 0..10 {
            m.feed(&[0.01], 50.0);
        }
        assert!((m.held_db - (top - 9.0)).abs() < 0.01, "{}", m.held_db);
    }

    #[test]
    fn a_clip_latches_until_reset() {
        let mut m = Meter::default();
        m.feed(&[0.2, 1.0], 50.0);
        m.feed(&[0.1], 50.0);
        assert!(m.clipped);
        m.reset_clip();
        assert!(!m.clipped);
    }
}
