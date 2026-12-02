//! The clip through the speakers, kept in step with the [`Transport`]
//! signal. The bundled clip (the same voice the waveform draws,
//! `assets/music/voice-clip.wav`) streams through an `AudioPlayer` whose
//! reported position moves the playhead. An opened file has no URL a
//! player reads, so it plays as WAV pieces of its samples loaded as
//! `Sound`s (the engine caps a sound at 5 s), the next loaded ahead.
//! Where nothing plays sound the app clock alone moves the playhead.

use std::{
    cell::RefCell,
    rc::Rc,
    task::{Poll, Waker},
    time::Duration,
};

use nsh_core::audio::{AudioEvent, PlayerSettings};
use nsh_core::prelude::*;

use super::decode::wav;
use super::transport::Transport;

/// The bundled clip, as the player loads it.
pub const CLIP: &str = "music/voice-clip.wav";
/// The clip's samples a second and length: the bundled file's.
pub const RATE: u32 = 8_000;
pub const SECONDS: f32 = 6.0;

/// How far a report may sit from the target of a seek and still be the
/// seek's own, in seconds; earlier reports are stale.
const SEEK_SLOP: f64 = 0.3;
/// An opened file's pieces, in seconds, under the engine's 5 s sound cap.
const PIECE: f64 = 4.5;
/// How long before a piece ends the next one loads.
const LEAD: f64 = 1.0;

/// What the speaker plays; `id` changes with every file opened.
#[derive(Clone)]
pub enum Track {
    Bundled,
    Opened {
        id: u32,
        samples: Rc<[f32]>,
        rate: u32,
    },
}

impl Track {
    fn id(&self) -> u32 {
        match self {
            Track::Bundled => 0,
            Track::Opened { id, .. } => *id,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Default)]
struct Want {
    playing: bool,
    cue: u32,
    position: f64,
}

/// One piece of an opened file: its span and, once loaded, its sound.
struct Piece {
    load: u32,
    start: f64,
    end: f64,
    sound: Option<Sound>,
}

/// A piece to load: its WAV bytes and the number its answer comes back to.
struct Load {
    load: u32,
    bytes: Vec<u8>,
}

#[derive(Default)]
struct Speaker {
    track: u32,
    player: Option<AudioPlayer>,
    /// The event task's, woken when the player opens.
    waker: Option<Waker>,
    /// It failed, or nothing plays sound here.
    off: bool,
    applied: Want,
    seeking: Option<f64>,
    /// An opened file's samples and rate.
    opened: Option<(Rc<[f32]>, u32)>,
    piece: Option<Piece>,
    next: Option<Piece>,
    loads: u32,
}

impl Speaker {
    fn new(track: &Track) -> Self {
        Speaker {
            track: track.id(),
            opened: match track {
                Track::Bundled => None,
                Track::Opened { samples, rate, .. } => Some((samples.clone(), *rate)),
            },
            ..Speaker::default()
        }
    }

    fn apply(&mut self, want: Want) -> Option<Load> {
        if self.opened.is_some() {
            let load = self.apply_pieces(want);
            self.applied = want;
            return load;
        }
        self.apply_player(want);
        None
    }

    fn apply_player(&mut self, want: Want) {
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

    /// A piece from `start`, as WAV bytes to load.
    fn piece(&mut self, start: f64) -> (Piece, Load) {
        let (samples, rate) = self.opened.clone().unwrap_or_else(|| (Rc::from([]), 1));
        let at = |t: f64| ((t * f64::from(rate)) as usize).min(samples.len());
        let end = (start + PIECE).min(samples.len() as f64 / f64::from(rate));
        self.loads = self.loads.wrapping_add(1);
        let bytes = wav(&samples[at(start)..at(end)], rate);
        let piece = Piece {
            load: self.loads,
            start,
            end,
            sound: None,
        };
        (
            piece,
            Load {
                load: self.loads,
                bytes,
            },
        )
    }

    fn apply_pieces(&mut self, want: Want) -> Option<Load> {
        if self.off {
            return None;
        }
        if !want.playing {
            if let Some(sound) = self.piece.take().and_then(|p| p.sound) {
                sound.stop();
            }
            self.next = None;
            return None;
        }
        let at = want.position;
        let jumped = want.cue != self.applied.cue || !self.applied.playing;
        let inside = |p: &Piece| (p.start..p.end).contains(&at);
        if jumped || !self.piece.as_ref().is_some_and(inside) {
            if let Some(sound) = self.piece.take().and_then(|p| p.sound) {
                sound.stop();
            }
            match self.next.take() {
                Some(next) if !jumped && inside(&next) => {
                    if let Some(sound) = &next.sound {
                        sound.play(1.0, 1.0);
                    }
                    self.piece = Some(next);
                }
                _ => {
                    let (piece, load) = self.piece(at);
                    self.piece = Some(piece);
                    return Some(load);
                }
            }
        }
        let end = self.piece.as_ref().map_or(0.0, |p| p.end);
        let total = self
            .opened
            .as_ref()
            .map_or(0.0, |(s, r)| s.len() as f64 / f64::from(*r));
        if self.next.is_none() && end < total && at >= end - LEAD {
            let (next, load) = self.piece(end);
            self.next = Some(next);
            return Some(load);
        }
        None
    }

    /// A piece's sound arrived: the playing piece's starts at once.
    fn loaded(&mut self, load: u32, sound: Result<Sound, AudioFailure>) {
        let sound = match sound {
            Ok(sound) => sound,
            Err(e) => {
                log::warn!("the opened file plays silently: {e:?}");
                self.off = true;
                return;
            }
        };
        if let Some(piece) = self.piece.as_mut().filter(|p| p.load == load) {
            if self.applied.playing {
                sound.play(1.0, 1.0);
            }
            piece.sound = Some(sound);
        } else if let Some(next) = self.next.as_mut().filter(|p| p.load == load) {
            next.sound = Some(sound);
        }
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

/// Plays `track` as `t` says for as long as the calling component lives.
pub fn attach(t: Signal<Transport>, track: impl Fn() -> Track + 'static) {
    let speaker = Rc::new(RefCell::new(Speaker::default()));
    effect({
        let speaker = speaker.clone();
        move || {
            let track = track();
            let want = t.with(|t| Want {
                playing: t.playing,
                cue: t.cue,
                position: t.position,
            });
            if speaker.borrow().track != track.id() {
                let waker = speaker.borrow_mut().waker.take();
                *speaker.borrow_mut() = Speaker::new(&track);
                speaker.borrow_mut().waker = waker;
            }
            let Some(Load { load, bytes }) = speaker.borrow_mut().apply(want) else {
                return;
            };
            let speaker = speaker.clone();
            spawn(async move {
                let sound = load_sound(bytes).await;
                speaker.borrow_mut().loaded(load, sound);
            });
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
        s.piece = None;
        s.next = None;
    });
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::showcase::audio::source::voice_clip;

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

    fn opened(seconds: f64) -> Speaker {
        let samples: Rc<[f32]> = vec![0.1; (seconds * 1_000.0) as usize].into();
        Speaker::new(&Track::Opened {
            id: 1,
            samples,
            rate: 1_000,
        })
    }

    fn play(at: f64, cue: u32) -> Want {
        Want {
            playing: true,
            cue,
            position: at,
        }
    }

    #[test]
    fn an_opened_file_plays_in_pieces_the_next_loaded_ahead() {
        let mut s = opened(10.0);
        let first = s.apply(play(0.0, 0)).expect("the first piece loads");
        assert_eq!(first.bytes.len(), 44 + 4_500 * 2);
        assert!(s.apply(play(2.0, 0)).is_none(), "inside the piece: nothing");
        let ahead = s
            .apply(play(3.6, 0))
            .expect("the next loads a second ahead");
        assert_eq!(ahead.bytes.len(), 44 + 4_500 * 2);
        assert!(s.apply(play(4.6, 0)).is_none(), "the next piece takes over");
        assert_eq!(s.piece.as_ref().map(|p| p.start), Some(4.5));
        let last = s.apply(play(8.2, 0)).expect("the last piece is shorter");
        assert_eq!(last.bytes.len(), 44 + 1_000 * 2);
        assert!(s.apply(play(9.5, 0)).is_none(), "nothing past the end");
    }

    #[test]
    fn a_seek_loads_from_the_new_position_and_a_pause_drops_the_pieces() {
        let mut s = opened(10.0);
        s.apply(play(0.0, 0));
        let seek = s.apply(play(7.0, 1)).expect("a seek loads afresh");
        assert_eq!(seek.bytes.len(), 44 + 3_000 * 2);
        assert!(s.apply(Want::default()).is_none());
        assert!(s.piece.is_none() && s.next.is_none());
    }
}
