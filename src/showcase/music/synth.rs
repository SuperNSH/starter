//! The albums' sound: one seamless 8-second loop per album, synthesized
//! from a table (tempo, key, scale, lead voice, drums) and a seeded melody,
//! as 22.05 kHz mono 16-bit WAV. The app bundles the output under
//! `assets/music/`; `cargo test --lib rewrite_music_assets -- --ignored`
//! rewrites it and a test checks it still matches, so this runs in tests.

use std::f32::consts::TAU;

use super::model::AlbumId;
use super::output::{LOOP_MS, source};

/// Samples a second.
pub const RATE: u32 = 22_050;
const FRAMES: usize = (RATE as u64 * LOOP_MS / 1000) as usize;

#[derive(Clone, Copy)]
enum Voice {
    /// A plucked string: bright, quickly fading harmonics.
    Pluck,
    /// A hollow square-ish lead (odd harmonics).
    Square,
    /// A soft triangle.
    Triangle,
    /// A buzzy saw (every harmonic).
    Saw,
    /// The saw driven into soft clipping.
    Drive,
    /// Slow, detuned sines that swell.
    Pad,
    /// A wobbling sine under tape hiss.
    Tape,
}

/// One album's sound: beats in the loop (its tempo), the key's root as a
/// MIDI note, minor or major, the lead, whether drums play, and the seed
/// of its melody.
struct Style {
    beats: u32,
    root: i32,
    minor: bool,
    voice: Voice,
    drums: bool,
    seed: u32,
}

/// By album id - 1: Indie, Electronic, Folk, Synthpop, Rock, Ambient, Pop,
/// Lo-fi. Each tempo differs (`beats` × 7.5 BPM).
const STYLES: [Style; 8] = [
    Style {
        beats: 14,
        root: 64,
        minor: false,
        voice: Voice::Pluck,
        drums: true,
        seed: 11,
    },
    Style {
        beats: 16,
        root: 69,
        minor: true,
        voice: Voice::Square,
        drums: true,
        seed: 23,
    },
    Style {
        beats: 12,
        root: 62,
        minor: false,
        voice: Voice::Triangle,
        drums: false,
        seed: 37,
    },
    Style {
        beats: 15,
        root: 67,
        minor: true,
        voice: Voice::Saw,
        drums: true,
        seed: 41,
    },
    Style {
        beats: 18,
        root: 57,
        minor: true,
        voice: Voice::Drive,
        drums: true,
        seed: 53,
    },
    Style {
        beats: 10,
        root: 60,
        minor: false,
        voice: Voice::Pad,
        drums: false,
        seed: 67,
    },
    Style {
        beats: 13,
        root: 72,
        minor: false,
        voice: Voice::Square,
        drums: true,
        seed: 79,
    },
    Style {
        beats: 11,
        root: 65,
        minor: true,
        voice: Voice::Tape,
        drums: true,
        seed: 97,
    },
];

const MAJOR: [i32; 7] = [0, 2, 4, 5, 7, 9, 11];
const MINOR: [i32; 7] = [0, 2, 3, 5, 7, 8, 10];

fn hz(midi: i32) -> f32 {
    440.0 * 2f32.powf((midi - 69) as f32 / 12.0)
}

/// The LCG every random choice draws from: the same loop on every run.
fn next(seed: &mut u32) -> u32 {
    *seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
    *seed >> 8
}

/// `len` samples of white noise in -1..1 from `seed`.
fn noise_burst(mut seed: u32, len: usize) -> Vec<f32> {
    (0..len)
        .map(|_| next(&mut seed) as f32 / (1 << 23) as f32 - 1.0)
        .collect()
}

/// The voice's waveform at `phase` (cycles) and `age` seconds into a note.
fn wave(voice: Voice, phase: f32, age: f32) -> f32 {
    let p = TAU * phase;
    let harmonics = |n: u32, odd_only: bool| {
        (1..=n)
            .filter(|h| !odd_only || h % 2 == 1)
            .map(|h| (p * h as f32).sin() / h as f32)
            .sum::<f32>()
    };
    match voice {
        Voice::Pluck => (1..=6)
            .map(|h| (p * h as f32).sin() * (-age * 6.0 * h as f32).exp() / h as f32)
            .sum(),
        Voice::Square => 0.8 * harmonics(7, true),
        Voice::Triangle => (phase.fract() * 4.0 - 2.0).abs() - 1.0,
        Voice::Saw => 0.6 * harmonics(8, false),
        Voice::Drive => (2.5 * harmonics(6, false)).tanh() * 0.7,
        Voice::Pad => 0.5 * (p.sin() + (p * 1.006).sin()) * (age * 4.0).min(1.0),
        Voice::Tape => (p + 0.15 * (TAU * 5.0 * age).sin()).sin(),
    }
}

/// Adds `f(frame, seconds)` for `len` frames from `start` into `out`, wrapping past
/// the end so a note that crosses the loop's seam rings into its start.
fn add(out: &mut [f32], start: usize, len: usize, f: impl Fn(usize, f32) -> f32) {
    for i in 0..len {
        out[(start + i) % out.len()] += f(i, i as f32 / RATE as f32);
    }
}

/// An album's loop as samples in -1..1 (an unknown album is silence).
pub fn album_loop(album: AlbumId) -> Vec<f32> {
    let mut out = vec![0.0_f32; FRAMES];
    let Some(style) = STYLES.get((album as usize).wrapping_sub(1)) else {
        return out;
    };
    let scale = if style.minor { MINOR } else { MAJOR };
    let beat = FRAMES / style.beats as usize;
    let eighth = beat / 2;
    let mut seed = style.seed;
    let mut degree = 0_i32;
    // The melody: a walk over the scale in eighths, with rests.
    for step in 0..style.beats as usize * 2 {
        let roll = next(&mut seed);
        degree = (degree + (roll % 5) as i32 - 2).clamp(-3, 9);
        if roll.is_multiple_of(7) {
            continue;
        }
        let octave = degree.div_euclid(7);
        let f = hz(style.root + 12 * octave + scale[degree.rem_euclid(7) as usize]);
        let held = if matches!(style.voice, Voice::Pad) {
            4
        } else {
            1
        };
        let len = eighth * held + eighth / 2;
        add(&mut out, step * eighth, len, |_, t| {
            let fade = (-t * 3.0).exp() * (1.0 - t / (len as f32 / RATE as f32));
            0.28 * fade * wave(style.voice, f * t, t)
        });
    }
    for b in 0..style.beats as usize {
        // The bass: the root, a fifth on every other beat, an octave down.
        let f = hz(style.root - 24 + if b % 2 == 1 { 7 } else { 0 });
        add(&mut out, b * beat, beat, |_, t| {
            0.22 * (TAU * f * t).sin() * (-t * 2.5).exp()
        });
        if !style.drums {
            continue;
        }
        if b % 2 == 0 {
            // A kick: a sine falling from 150 Hz.
            add(&mut out, b * beat, beat / 2, |_, t| {
                0.4 * (TAU * (60.0 * t + 15.0 * (1.0 - (-t * 30.0).exp()))).sin()
                    * (-t * 18.0).exp()
            });
        } else {
            let snare = noise_burst(style.seed ^ b as u32, beat / 3);
            add(&mut out, b * beat, snare.len(), |i, t| {
                0.15 * snare[i] * (-t * 25.0).exp()
            });
        }
        let hat = noise_burst(style.seed.wrapping_add(b as u32 * 977), eighth / 4);
        add(&mut out, b * beat + eighth, hat.len(), |i, t| {
            0.05 * hat[i] * (-t * 60.0).exp()
        });
    }
    if matches!(style.voice, Voice::Tape) {
        for (s, n) in out.iter_mut().zip(noise_burst(style.seed, FRAMES)) {
            *s += 0.012 * n;
        }
    }
    let peak = out.iter().fold(0.0_f32, |m, s| m.max(s.abs()));
    let gain = if peak > 0.0 { 0.85 / peak } else { 0.0 };
    out.iter().map(|s| s * gain).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// `samples` (-1..1) as a mono 16-bit PCM WAV file at `rate`.
    fn wav(samples: &[f32], rate: u32) -> Vec<u8> {
        let data = (samples.len() * 2) as u32;
        let mut out = Vec::with_capacity(44 + data as usize);
        out.extend_from_slice(b"RIFF");
        out.extend_from_slice(&(36 + data).to_le_bytes());
        out.extend_from_slice(b"WAVEfmt ");
        out.extend_from_slice(&16_u32.to_le_bytes());
        out.extend_from_slice(&1_u16.to_le_bytes());
        out.extend_from_slice(&1_u16.to_le_bytes());
        out.extend_from_slice(&rate.to_le_bytes());
        out.extend_from_slice(&(rate * 2).to_le_bytes());
        out.extend_from_slice(&2_u16.to_le_bytes());
        out.extend_from_slice(&16_u16.to_le_bytes());
        out.extend_from_slice(b"data");
        out.extend_from_slice(&data.to_le_bytes());
        for s in samples {
            let v = (s.clamp(-1.0, 1.0) * i16::MAX as f32).round() as i16;
            out.extend_from_slice(&v.to_le_bytes());
        }
        out
    }

    fn asset(album: AlbumId) -> std::path::PathBuf {
        std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("assets")
            .join(source(album))
    }

    fn rms(s: &[f32]) -> f32 {
        (s.iter().map(|x| x * x).sum::<f32>() / s.len() as f32).sqrt()
    }

    #[test]
    fn every_album_loops_eight_loud_seconds_the_same_on_every_run() {
        for album in 1..=STYLES.len() as AlbumId {
            let a = album_loop(album);
            assert_eq!(a.len(), 8 * RATE as usize);
            assert_eq!(a, album_loop(album));
            let peak = a.iter().fold(0.0_f32, |m, s| m.max(s.abs()));
            assert!((0.84..=0.851).contains(&peak), "album {album}: peak {peak}");
            assert!(rms(&a) > 0.05, "album {album} is too quiet");
        }
        assert!(album_loop(99).iter().all(|s| *s == 0.0));
    }

    #[test]
    fn albums_differ_in_tempo_and_sound() {
        let mut beats: Vec<u32> = STYLES.iter().map(|s| s.beats).collect();
        beats.sort_unstable();
        beats.dedup();
        assert_eq!(beats.len(), STYLES.len(), "a tempo each");
        let loops: Vec<Vec<f32>> = (1..=8).map(album_loop).collect();
        for (i, a) in loops.iter().enumerate() {
            for b in &loops[i + 1..] {
                let dot: f32 = a.iter().zip(b).map(|(x, y)| x * y).sum();
                let cos = dot / (rms(a) * rms(b) * a.len() as f32);
                assert!(cos.abs() < 0.5, "two loops sound alike ({cos})");
            }
        }
    }

    #[test]
    fn wav_writes_a_mono_16_bit_header_and_clamps() {
        let bytes = wav(&[0.0, 1.0, -2.0], 8_000);
        assert_eq!(&bytes[..4], b"RIFF");
        assert_eq!(&bytes[8..16], b"WAVEfmt ");
        assert_eq!(u16::from_le_bytes([bytes[22], bytes[23]]), 1, "mono");
        assert_eq!(u32::from_le_bytes(bytes[24..28].try_into().unwrap()), 8_000);
        assert_eq!(u16::from_le_bytes([bytes[34], bytes[35]]), 16, "bits");
        assert_eq!(u32::from_le_bytes(bytes[40..44].try_into().unwrap()), 6);
        let samples: Vec<i16> = bytes[44..]
            .chunks(2)
            .map(|c| i16::from_le_bytes([c[0], c[1]]))
            .collect();
        assert_eq!(samples, [0, i16::MAX, -i16::MAX]);
    }

    /// The committed loops are this generator's output; libm's last bits
    /// may differ between platforms, hence the tolerance.
    #[test]
    fn the_bundled_loops_match_the_generator() {
        let mut total = 0;
        for album in 1..=STYLES.len() as AlbumId {
            let file = std::fs::read(asset(album)).expect("the loop is committed");
            total += file.len();
            let fresh = wav(&album_loop(album), RATE);
            assert_eq!(file.len(), fresh.len(), "album {album}");
            assert_eq!(file[..44], fresh[..44]);
            let worst = file[44..]
                .chunks(2)
                .zip(fresh[44..].chunks(2))
                .map(|(a, b)| {
                    i16::from_le_bytes([a[0], a[1]]).abs_diff(i16::from_le_bytes([b[0], b[1]]))
                })
                .max()
                .unwrap_or(0);
            assert!(worst <= 2, "album {album} differs by {worst}");
        }
        assert!(total < 3_000_000, "{total} bytes of loops");
    }

    /// Rewrites `assets/music/album-*.wav` from the generator.
    #[test]
    #[ignore = "writes the committed assets"]
    fn rewrite_music_assets() {
        for album in 1..=STYLES.len() as AlbumId {
            let path = asset(album);
            std::fs::create_dir_all(path.parent().unwrap()).unwrap();
            std::fs::write(path, wav(&album_loop(album), RATE)).unwrap();
        }
    }
}
