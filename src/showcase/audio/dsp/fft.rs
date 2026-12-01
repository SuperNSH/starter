//! A small in-place radix-2 FFT, and the spectrum the page draws from it:
//! Hann-windowed magnitudes folded into log-spaced bands in decibels.

use std::f32::consts::PI;

/// The FFT of `re` + i`im`, in place (iterative Cooley-Tukey). The length
/// must be a power of two.
pub fn fft(re: &mut [f32], im: &mut [f32]) {
    let n = re.len();
    assert!(
        n.is_power_of_two() && im.len() == n,
        "a power-of-two length"
    );
    // Bit-reversal permutation.
    let mut j = 0;
    for i in 1..n {
        let mut bit = n >> 1;
        while j & bit != 0 {
            j ^= bit;
            bit >>= 1;
        }
        j |= bit;
        if i < j {
            re.swap(i, j);
            im.swap(i, j);
        }
    }
    let mut len = 2;
    while len <= n {
        let angle = -2.0 * PI / len as f32;
        let (w_re, w_im) = (angle.cos(), angle.sin());
        for start in (0..n).step_by(len) {
            let (mut c_re, mut c_im) = (1.0_f32, 0.0_f32);
            for k in 0..len / 2 {
                let (a, b) = (start + k, start + k + len / 2);
                let t_re = re[b] * c_re - im[b] * c_im;
                let t_im = re[b] * c_im + im[b] * c_re;
                re[b] = re[a] - t_re;
                im[b] = im[a] - t_im;
                re[a] += t_re;
                im[a] += t_im;
                let next = c_re * w_re - c_im * w_im;
                c_im = c_re * w_im + c_im * w_re;
                c_re = next;
            }
        }
        len <<= 1;
    }
}

/// The magnitudes of bins `0..n/2` of `samples` under a Hann window,
/// scaled so a full-scale sine on a bin reads 1.0.
pub fn magnitudes(samples: &[f32]) -> Vec<f32> {
    let n = samples.len();
    let window: Vec<f32> = (0..n)
        .map(|i| 0.5 - 0.5 * (2.0 * PI * i as f32 / n as f32).cos())
        .collect();
    let gain: f32 = window.iter().sum::<f32>() / 2.0;
    let mut re: Vec<f32> = samples.iter().zip(&window).map(|(s, w)| s * w).collect();
    let mut im = vec![0.0; n];
    fft(&mut re, &mut im);
    (0..n / 2)
        .map(|k| (re[k] * re[k] + im[k] * im[k]).sqrt() / gain)
        .collect()
}

/// The lowest level a band shows, in dBFS; quieter reads as empty.
pub const FLOOR_DB: f32 = -80.0;

/// `count` bands spaced evenly in log frequency from `low` to `high` Hz,
/// each the loudest bin in it, as 0..1 of the range [`FLOOR_DB`]..0 dB.
pub fn bands(mags: &[f32], sample_rate: f32, count: usize, low: f32, high: f32) -> Vec<f32> {
    let bin_hz = sample_rate / (mags.len() * 2) as f32;
    let ratio = (high / low).powf(1.0 / count as f32);
    (0..count)
        .map(|b| {
            let (from, to) = (low * ratio.powi(b as i32), low * ratio.powi(b as i32 + 1));
            let first = ((from / bin_hz).floor() as usize).min(mags.len() - 1);
            let last = ((to / bin_hz).ceil() as usize).clamp(first + 1, mags.len());
            let peak = mags[first..last].iter().copied().fold(0.0_f32, f32::max);
            let db = 20.0 * peak.max(1e-9).log10();
            ((db - FLOOR_DB) / -FLOOR_DB).clamp(0.0, 1.0)
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn an_impulse_has_a_flat_spectrum() {
        let mut re = vec![0.0; 16];
        let mut im = vec![0.0; 16];
        re[0] = 1.0;
        fft(&mut re, &mut im);
        for k in 0..16 {
            assert!((re[k] - 1.0).abs() < 1e-5 && im[k].abs() < 1e-5);
        }
    }

    #[test]
    fn a_sine_peaks_on_its_bin_at_unit_scale() {
        let n = 1024;
        let bin = 37;
        let s: Vec<f32> = (0..n)
            .map(|i| (2.0 * PI * bin as f32 * i as f32 / n as f32).sin())
            .collect();
        let m = magnitudes(&s);
        let top = (0..m.len()).max_by(|&a, &b| m[a].total_cmp(&m[b])).unwrap();
        assert_eq!(top, bin);
        assert!((m[bin] - 1.0).abs() < 0.01, "{}", m[bin]);
    }

    #[test]
    fn parseval_holds() {
        let n = 64;
        let s: Vec<f32> = (0..n)
            .map(|i| ((i * 7919) % 13) as f32 / 13.0 - 0.5)
            .collect();
        let energy: f32 = s.iter().map(|x| x * x).sum();
        let mut re = s.clone();
        let mut im = vec![0.0; n];
        fft(&mut re, &mut im);
        let spectral: f32 = re.iter().zip(&im).map(|(r, i)| r * r + i * i).sum::<f32>() / n as f32;
        assert!((energy - spectral).abs() < 1e-3, "{energy} vs {spectral}");
    }

    #[test]
    fn bands_place_a_tone_and_read_silence_as_empty() {
        let n = 1024;
        let rate = 16_000.0;
        let tone: Vec<f32> = (0..n)
            .map(|i| (2.0 * PI * 1000.0 * i as f32 / rate).sin())
            .collect();
        let b = bands(&magnitudes(&tone), rate, 24, 60.0, 8000.0);
        let top = (0..b.len()).max_by(|&x, &y| b[x].total_cmp(&b[y])).unwrap();
        // 1 kHz sits where log(1000/60)/log(8000/60) puts it.
        let expected = ((1000.0_f32 / 60.0).ln() / (8000.0_f32 / 60.0).ln() * 24.0) as usize;
        assert!(top.abs_diff(expected) <= 1, "{top} vs {expected}");
        assert!(b[top] > 0.95);
        let quiet = bands(&magnitudes(&vec![0.0; n]), rate, 24, 60.0, 8000.0);
        assert!(quiet.iter().all(|&v| v == 0.0));
    }
}
