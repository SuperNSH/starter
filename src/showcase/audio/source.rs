//! Where audio comes from: the input seam the live section reads, and the
//! synthetic sources behind it (a speech-like voice and a tone). A real
//! microphone is one more [`InputSource`] that drains what its device
//! callback buffered.

use std::f32::consts::TAU;

/// A mono input, pulled once per tick of the app clock.
pub trait InputSource {
    fn sample_rate(&self) -> u32;
    /// Appends up to `frames` samples in -1..1: a generator makes exactly
    /// that many, a device appends whatever it has buffered since.
    fn pull(&mut self, frames: usize, out: &mut Vec<f32>);
}

/// A tiny LCG for the noise floor: the same hiss on every run.
fn noise(state: &mut u32) -> f32 {
    *state = state.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
    (*state >> 8) as f32 / (1 << 24) as f32 * 2.0 - 1.0
}

/// How strongly the vocal tract passes `hz`: three formant bumps over a
/// small floor, so harmonics near them dominate as in an open vowel.
fn formants(hz: f32) -> f32 {
    let bump = |centre: f32, width: f32| (-((hz - centre) / width).powi(2)).exp();
    bump(700.0, 250.0) + 0.7 * bump(1200.0, 300.0) + 0.4 * bump(2500.0, 400.0) + 0.15
}

/// A speech-like voice: a gliding pitch with formant-shaped harmonics,
/// syllables at four a second, phrases with pauses, and a noise floor.
pub struct Voice {
    rate: f32,
    n: u64,
    phase: f32,
    seed: u32,
}

impl Voice {
    pub fn new(rate: u32) -> Self {
        Self {
            rate: rate as f32,
            n: 0,
            phase: 0.0,
            seed: 0x2545_F491,
        }
    }

    fn sample(&mut self) -> f32 {
        let t = self.n as f32 / self.rate;
        self.n += 1;
        let f0 = 130.0 + 25.0 * (TAU * 0.5 * t).sin() + 10.0 * (TAU * 3.0 * t).sin();
        self.phase = (self.phase + TAU * f0 / self.rate) % TAU;
        let (mut voiced, mut weight) = (0.0, 0.0);
        for h in 1..=10 {
            let w = formants(f0 * h as f32);
            voiced += w * (self.phase * h as f32).sin();
            weight += w;
        }
        // 2.4 s of speech, then 0.8 s of pause; syllables vary in stress.
        let speaking = t % 3.2 < 2.4;
        let syllable = (t * 4.0) as u32;
        let stress = 0.55 + 0.45 * ((syllable.wrapping_mul(2_654_435_761) >> 24) as f32 / 255.0);
        let envelope = if speaking {
            (std::f32::consts::PI * (t * 4.0).fract()).sin().powi(2) * stress
        } else {
            0.0
        };
        0.45 * envelope * voiced / weight + 0.01 * noise(&mut self.seed)
    }
}

impl InputSource for Voice {
    fn sample_rate(&self) -> u32 {
        self.rate as u32
    }

    fn pull(&mut self, frames: usize, out: &mut Vec<f32>) {
        out.extend((0..frames).map(|_| self.sample()));
    }
}

/// A steady 440 Hz tone with a slow tremolo: a clean line on the
/// spectrum.
pub struct Tone {
    rate: f32,
    n: u64,
}

impl Tone {
    pub fn new(rate: u32) -> Self {
        Self {
            rate: rate as f32,
            n: 0,
        }
    }
}

impl InputSource for Tone {
    fn sample_rate(&self) -> u32 {
        self.rate as u32
    }

    fn pull(&mut self, frames: usize, out: &mut Vec<f32>) {
        out.extend((0..frames).map(|_| {
            let t = self.n as f32 / self.rate;
            self.n += 1;
            0.3 * (0.8 + 0.2 * (TAU * 0.5 * t).sin()) * (TAU * 440.0 * t).sin()
        }));
    }
}

/// A clip of the voice, `seconds` long at `rate`: the player's material.
pub fn voice_clip(rate: u32, seconds: f32) -> Vec<f32> {
    let mut out = Vec::new();
    Voice::new(rate).pull((rate as f32 * seconds) as usize, &mut out);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_voice_is_deterministic_bounded_and_pauses() {
        let a = voice_clip(8_000, 3.2);
        assert_eq!(a, voice_clip(8_000, 3.2));
        assert!(a.iter().all(|s| s.abs() < 0.5));
        let loud = |r: std::ops::Range<f32>| {
            let s = &a[(r.start * 8_000.0) as usize..(r.end * 8_000.0) as usize];
            s.iter().fold(0.0_f32, |m, x| m.max(x.abs()))
        };
        assert!(loud(0.0..2.4) > 0.2, "speech is loud");
        assert!(loud(2.45..3.15) < 0.02, "the pause is the noise floor");
    }

    #[test]
    fn a_source_pulls_what_it_is_asked() {
        let mut out = Vec::new();
        let mut tone = Tone::new(16_000);
        tone.pull(800, &mut out);
        tone.pull(800, &mut out);
        assert_eq!(out.len(), 1600);
        assert!(out.iter().all(|s| s.abs() <= 0.3));
    }
}
