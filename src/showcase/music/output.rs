use std::{
    cell::RefCell,
    rc::Rc,
    task::{Poll, Waker},
    time::Duration,
};

use nsh_core::audio::{AudioError, AudioEvent, PlayerSettings};
use nsh_core::prelude::*;

use super::model::{AlbumId, TrackId, library};
use super::player::Player;

pub const LOOP_MS: u64 = 8_000;

const TRACK_RATES: [f32; 8] = [1.0, 0.9, 1.1, 0.95, 1.05, 0.85, 1.15, 0.92];

pub fn source(album: AlbumId) -> String {
    format!("music/album-{album}.wav")
}

pub fn track_rate(track: TrackId) -> f32 {
    let number = library().track(track).map_or(1, |t| t.number);
    TRACK_RATES[(number as usize - 1) % TRACK_RATES.len()]
}

const TOLERANCE_MS: i64 = 300;

#[derive(Clone, Copy, PartialEq, Default)]
struct Want {
    track: Option<TrackId>,
    playing: bool,
    volume: f32,
    cue: u32,
    position_ms: u64,
}

impl Want {
    fn of(p: &Player) -> Want {
        Want {
            track: p.current(),
            playing: p.playing(),
            volume: p.volume,
            cue: p.cue,
            position_ms: p.position_ms,
        }
    }
}

#[derive(Default)]
struct Speaker {
    player: Option<AudioPlayer>,
    waker: Option<Waker>,
    off: bool,
    failed: Option<AlbumId>,
    album: Option<AlbumId>,
    applied: Want,
    seeking: Option<u64>,
    heard: bool,
}

enum Follow {
    Drift(u64),
    Pause,
}

pub fn loop_position(ms: u64, rate: f32) -> u64 {
    (ms as f64 * f64::from(rate)).round() as u64 % LOOP_MS
}

pub fn loop_drift(heard: u64, expected: u64) -> i64 {
    let (len, d) = (LOOP_MS as i64, heard as i64 - expected as i64);
    (d + len / 2).rem_euclid(len) - len / 2
}

impl Speaker {
    fn apply(&mut self, want: Want) {
        if self.off {
            return;
        }
        let Some(track) = want.track else {
            if let Some(p) = self.player.as_ref().filter(|_| self.applied.playing) {
                p.pause();
            }
            self.applied = want;
            return;
        };
        let (album, rate) = (library().album_of(track), track_rate(track));
        let fresh = self.album != Some(album) || self.player.is_none();
        if fresh && self.failed == Some(album) {
            self.applied = want;
            return;
        }
        if fresh && !want.playing {
            self.player = None;
            self.album = None;
            self.applied = want;
            return;
        }
        if fresh {
            let mut settings = PlayerSettings::default();
            settings.volume = want.volume;
            settings.rate = rate;
            settings.looped = true;
            self.player = Some(audio_player(&source(album), settings));
            self.album = Some(album);
            if let Some(waker) = self.waker.take() {
                waker.wake();
            }
        }
        let Some(p) = self.player.as_ref() else {
            return;
        };
        let mut settings = p.settings();
        settings.volume = want.volume;
        settings.rate = rate;
        p.set_settings(settings);
        if want.cue != self.applied.cue || want.track != self.applied.track || fresh {
            let at = loop_position(want.position_ms, rate);
            if !(fresh && at == 0) {
                p.seek(Duration::from_millis(at));
                self.seeking = Some(at);
            }
        }
        if want.playing != self.applied.playing || fresh {
            if want.playing {
                self.heard = false;
                p.play();
            } else {
                p.pause();
            }
        }
        self.applied = want;
    }

    fn on_event(&mut self, event: AudioEvent) -> Option<Follow> {
        match event {
            AudioEvent::Failed { error, message } => {
                log::warn!("music plays silently: {message} ({})", error.as_str());
                if error == AudioError::Unavailable {
                    self.off = true;
                } else {
                    self.failed = self.album;
                }
                self.player = None;
                None
            }
            AudioEvent::Progress { position, .. } => {
                let at = position.as_millis() as u64;
                if let Some(target) = self.seeking {
                    if loop_drift(at, target).abs() > TOLERANCE_MS {
                        return None;
                    }
                    self.seeking = None;
                }
                self.heard = true;
                Some(Follow::Drift(at))
            }
            AudioEvent::Paused if self.heard && self.applied.playing => Some(Follow::Pause),
            _ => None,
        }
    }
}

pub fn attach(player: Signal<Player>) {
    let speaker = Rc::new(RefCell::new(Speaker::default()));
    effect({
        let speaker = speaker.clone();
        move || {
            let want = player.with(Want::of);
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
            let follow = events.borrow_mut().on_event(event);
            match follow {
                Some(Follow::Drift(heard)) => player.update(|p| {
                    let Some(track) = p.current() else { return };
                    let rate = track_rate(track);
                    let drift = loop_drift(heard, loop_position(p.position_ms, rate));
                    if drift.abs() > TOLERANCE_MS {
                        p.correct((drift as f32 / rate) as i64);
                    }
                }),
                Some(Follow::Pause) => player.update(|p| {
                    if p.playing() {
                        p.toggle();
                    }
                }),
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

    #[test]
    fn tracks_play_their_album_at_their_own_rate() {
        assert_eq!(track_rate(101), 1.0);
        assert_eq!(track_rate(102), 0.9);
        assert_ne!(track_rate(103), track_rate(104));
        for t in &library().tracks {
            assert!((0.5..=2.0).contains(&track_rate(t.id)));
        }
        assert_eq!(source(3), "music/album-3.wav");
    }

    #[test]
    fn a_track_position_maps_onto_its_loop_at_its_rate() {
        assert_eq!(loop_position(0, 1.0), 0);
        assert_eq!(loop_position(9_000, 1.0), 1_000);
        assert_eq!(loop_position(10_000, 0.9), 1_000);
        assert_eq!(loop_position(5_000, 1.1), 5_500);
    }

    #[test]
    fn drift_takes_the_short_way_round_the_loop() {
        assert_eq!(loop_drift(1_200, 1_000), 200);
        assert_eq!(loop_drift(1_000, 1_200), -200);
        assert_eq!(loop_drift(100, 7_900), 200, "past the seam");
        assert_eq!(loop_drift(7_900, 100), -200);
    }
}
