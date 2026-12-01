//! The clip through the speakers: an `AudioPlayer` of the bundled clip
//! (the same voice the waveform draws, `assets/music/voice-clip.wav`),
//! kept in step with the [`Transport`] signal, its reported position
//! moving the playhead. Where nothing plays sound the player fails at
//! once and the app clock alone moves the playhead.

use std::{
    cell::RefCell,
    rc::Rc,
    task::{Poll, Waker},
    time::Duration,
};

use nsh_core::audio::{AudioEvent, PlayerSettings};
use nsh_core::prelude::*;

use super::transport::Transport;

/// The bundled clip, as the player loads it.
pub const CLIP: &str = "music/voice-clip.wav";
/// The clip's samples a second and length: the bundled file's.
pub const RATE: u32 = 8_000;
pub const SECONDS: f32 = 6.0;

/// How far a report may sit from the target of a seek and still be the
/// seek's own, in seconds; earlier reports are stale.
const SEEK_SLOP: f64 = 0.3;

#[derive(Clone, Copy, PartialEq, Default)]
struct Want {
    playing: bool,
    cue: u32,
    position: f64,
}

#[derive(Default)]
struct Speaker {
    player: Option<AudioPlayer>,
    /// The event task's, woken when the player opens.
    waker: Option<Waker>,
    /// It failed, or nothing plays sound here.
    off: bool,
    applied: Want,
    seeking: Option<f64>,
}

impl Speaker {
    fn apply(&mut self, want: Want) {
        if self.off || (self.player.is_none() && !want.playing) {
            self.applied = want;
            return;
        }
        let fresh = self.player.is_none();
        if fresh {
            self.player = Some(audio_player(CLIP, PlayerSettings::default()));
            if let Some(waker) = self.waker.take() {
                waker.wake();
            }
        }
        let Some(p) = self.player.as_ref() else {
            return;
        };
        if want.cue != self.applied.cue || (fresh && want.position > 0.0) {
            p.seek(Duration::from_secs_f64(want.position));
            self.seeking = Some(want.position);
        }
        if want.playing != self.applied.playing || fresh {
            if want.playing {
                p.play();
            } else {
                p.pause();
            }
        }
        self.applied = want;
    }

    /// Whether `event` moves the playhead, and to where (`None`: the end).
    fn on_event(&mut self, event: AudioEvent) -> Option<Option<f64>> {
        match event {
            AudioEvent::Failed { error, message } => {
                log::warn!("the clip plays silently: {message} ({})", error.as_str());
                self.off = true;
                self.player = None;
                None
            }
            AudioEvent::Progress { position, .. } => {
                let at = position.as_secs_f64();
                if let Some(target) = self.seeking {
                    if (at - target).abs() > SEEK_SLOP {
                        return None;
                    }
                    self.seeking = None;
                }
                Some(Some(at))
            }
            AudioEvent::Ended => Some(None),
            _ => None,
        }
    }
}

/// Plays the clip as `t` says for as long as the calling component lives.
pub fn attach(t: Signal<Transport>) {
    let speaker = Rc::new(RefCell::new(Speaker::default()));
    effect({
        let speaker = speaker.clone();
        move || {
            let want = t.with(|t| Want {
                playing: t.playing,
                cue: t.cue,
                position: t.position,
            });
            speaker.borrow_mut().apply(want);
        }
    });
    let events = speaker.clone();
    spawn(async move {
        loop {
            let event = std::future::poll_fn(|cx| {
                let mut guard = events.borrow_mut();
                let s = &mut *guard;
                s.waker = Some(cx.waker().clone());
                match s.player.as_mut().map(|p| p.poll_next(cx)) {
                    Some(Poll::Ready(Some(event))) => Poll::Ready(event),
                    Some(Poll::Ready(None)) => {
                        s.player = None;
                        Poll::Pending
                    }
                    _ => Poll::Pending,
                }
            })
            .await;
            // Released before the playhead moves: its effect borrows it.
            let moved = events.borrow_mut().on_event(event);
            match moved {
                Some(Some(at)) => t.update(|t| t.follow(at)),
                Some(None) => t.update(Transport::ended),
                None => {}
            }
        }
    });
    cleanup(move || {
        let mut s = speaker.borrow_mut();
        s.player = None;
        s.waker = None;
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::showcase::audio::source::voice_clip;

    /// `samples` (-1..1) as a mono 16-bit PCM WAV file at `rate`.
    fn wav(samples: &[f32], rate: u32) -> Vec<u8> {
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
            let v = (s.clamp(-1.0, 1.0) * i16::MAX as f32).round() as i16;
            out.extend_from_slice(&v.to_le_bytes());
        }
        out
    }

    fn asset() -> std::path::PathBuf {
        std::path::Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("assets")
            .join(CLIP)
    }

    #[test]
    fn the_bundled_clip_is_the_voice_the_waveform_draws() {
        let file = std::fs::read(asset()).expect("the clip is committed");
        let fresh = wav(&voice_clip(RATE, SECONDS), RATE);
        assert_eq!(file.len(), 44 + (RATE as f32 * SECONDS) as usize * 2);
        assert_eq!(file[..44], fresh[..44]);
        let worst = file[44..]
            .chunks(2)
            .zip(fresh[44..].chunks(2))
            .map(|(a, b)| {
                i16::from_le_bytes([a[0], a[1]]).abs_diff(i16::from_le_bytes([b[0], b[1]]))
            })
            .max();
        assert!(worst.is_some_and(|w| w <= 2), "{worst:?}");
    }

    /// Rewrites `assets/music/voice-clip.wav` from the voice.
    #[test]
    #[ignore = "writes the committed asset"]
    fn rewrite_clip_asset() {
        std::fs::write(asset(), wav(&voice_clip(RATE, SECONDS), RATE)).unwrap();
    }
}
