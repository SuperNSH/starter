//! The audio DSP: the spectrum of a window of samples, its bands, the level
//! meter and the waveform pyramid.

use nsh_core::prelude::*;

pub(crate) mod fft;
pub(crate) mod meter;
pub(crate) mod pyramid;

pub use meter::Meter;

/// The spectrum of a window of samples and its bands, as the live view and
/// the clip view draw them.
#[module]
pub struct Dsp;

#[module]
impl Dsp {
    /// A level at or below this reads as silence, in dBFS.
    pub const SILENCE_DB: f32 = meter::SILENCE_DB;

    /// The magnitude of each frequency bin from 0 to Nyquist of a window of
    /// `samples` (any length), Hann-windowed and scaled so a full-scale sine
    /// reads 1 on its bin: `samples.len() / 2` values.
    pub fn magnitudes(samples: Vec<f32>) -> Vec<f32> {
        fft::magnitudes(&samples)
    }

    /// The loudness of `count` logarithmically spaced bands from `low` to
    /// `high` Hz in a spectrum `mags` sampled at `sample_rate`, each from 0
    /// (silence, `-80` dBFS) to 1 (full scale): the peak of the band's bins.
    pub fn bands(mags: Vec<f32>, sample_rate: f32, count: usize, low: f32, high: f32) -> Vec<f32> {
        fft::bands(&mags, sample_rate, count, low, high)
    }

    /// A level from 0 to 1 as dBFS, `-60` for silence.
    pub fn to_db(level: f32) -> f32 {
        meter::to_db(level)
    }

    /// The centre frequency, in Hz, of band `band` of `count` logarithmic
    /// bands from `low` to `high` Hz.
    pub fn band_hz(band: usize, count: usize, low: f32, high: f32) -> f32 {
        let ratio = (high / low).powf(1.0 / count as f32);
        low * ratio.powf(band as f32 + 0.5)
    }
}
