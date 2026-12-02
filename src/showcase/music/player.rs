//! The playback engine: plain data the page keeps in one signal. Time
//! moves through [`Player::tick`], which the page calls from an interval
//! on the app clock (so a manual clock drives it in tests), and through
//! [`Player::correct`] when the real speaker reports where it is.

use std::collections::BTreeSet;

use super::model::{TrackId, library};

/// Below this position, Previous goes to the previous track; past it,
/// Previous restarts the current one (as most players do).
const RESTART_AFTER_MS: u64 = 3_000;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Status {
    #[default]
    Stopped,
    Playing,
    Paused,
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Repeat {
    #[default]
    Off,
    All,
    One,
}

impl Repeat {
    pub fn next(self) -> Self {
        match self {
            Repeat::Off => Repeat::All,
            Repeat::All => Repeat::One,
            Repeat::One => Repeat::Off,
        }
    }

    pub fn name(self) -> &'static str {
        match self {
            Repeat::Off => "Repeat off",
            Repeat::All => "Repeat all",
            Repeat::One => "Repeat one",
        }
    }
}

/// One entry of the Up next queue: the id tells two queued copies of the
/// same track apart.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Queued {
    pub id: u32,
    pub track: TrackId,
}

#[derive(Clone, Debug, PartialEq)]
pub struct Player {
    /// What is playing from: an album's or the playlist's tracks, in order.
    context: Vec<TrackId>,
    pub context_name: String,
    /// Indices into `context` in play order: identity, or a shuffle.
    order: Vec<usize>,
    /// The position in `order` of the context's current track.
    at: usize,
    /// A queued track playing in place of the context's.
    from_queue: Option<TrackId>,
    pub queue: Vec<Queued>,
    next_queued: u32,
    pub status: Status,
    pub position_ms: u64,
    /// Counts the jumps of `position_ms` (a seek, a restart, another
    /// track), which the speaker follows with a seek of its own.
    pub cue: u32,
    pub repeat: Repeat,
    pub shuffle: bool,
    shuffles: u32,
    pub volume: f32,
    pub liked: BTreeSet<TrackId>,
}

impl Default for Player {
    fn default() -> Self {
        Self {
            context: Vec::new(),
            context_name: String::new(),
            order: Vec::new(),
            at: 0,
            from_queue: None,
            queue: Vec::new(),
            next_queued: 1,
            status: Status::Stopped,
            position_ms: 0,
            cue: 0,
            repeat: Repeat::Off,
            shuffle: false,
            shuffles: 0,
            volume: 0.8,
            liked: BTreeSet::new(),
        }
    }
}

impl Player {
    /// The track the bar shows, playing or not.
    pub fn current(&self) -> Option<TrackId> {
        self.from_queue
            .or_else(|| self.order.get(self.at).map(|&i| self.context[i]))
    }

    pub fn duration_ms(&self) -> u64 {
        self.current().map_or(0, |t| library().duration(t))
    }

    pub fn playing(&self) -> bool {
        self.status == Status::Playing
    }

    /// Plays `tracks` from `start`, replacing the context.
    pub fn play_context(&mut self, name: &str, tracks: Vec<TrackId>, start: usize) {
        if start >= tracks.len() {
            return;
        }
        self.context = tracks;
        self.context_name = name.to_owned();
        self.from_queue = None;
        self.order = (0..self.context.len()).collect();
        self.at = start;
        if self.shuffle {
            self.reshuffle();
        }
        self.jump_to(0);
        self.status = Status::Playing;
    }

    /// Moves the position somewhere time did not take it.
    fn jump_to(&mut self, ms: u64) {
        self.position_ms = ms;
        self.cue = self.cue.wrapping_add(1);
    }

    /// Play and pause; with nothing current, starts the queue's first.
    /// After the context ended, the queue plays first, then it starts over.
    pub fn toggle(&mut self) {
        match self.status {
            Status::Playing => self.status = Status::Paused,
            Status::Stopped if self.current().is_some() => {
                self.jump_to(0);
                if self.queue.is_empty() {
                    self.at = 0;
                } else {
                    self.from_queue = Some(self.queue.remove(0).track);
                }
                self.status = Status::Playing;
            }
            _ if self.current().is_some() => self.status = Status::Playing,
            _ => {
                if !self.queue.is_empty() {
                    self.from_queue = Some(self.queue.remove(0).track);
                    self.jump_to(0);
                    self.status = Status::Playing;
                }
            }
        }
    }

    /// Moves time on by `ms`; a track that ends advances per the repeat
    /// and shuffle rules.
    pub fn tick(&mut self, ms: u64) {
        if self.status != Status::Playing {
            return;
        }
        self.position_ms += ms;
        if self.position_ms >= self.duration_ms() {
            if self.repeat == Repeat::One {
                self.jump_to(0);
            } else {
                self.advance();
            }
        }
    }

    /// The Next button: Repeat one does not hold a manual skip.
    pub fn next(&mut self) {
        if self.current().is_some() {
            self.advance();
        }
    }

    /// The queue first, then the context's next in order; past the end it
    /// wraps with Repeat all and stops otherwise, on the last track.
    fn advance(&mut self) {
        self.jump_to(0);
        if !self.queue.is_empty() {
            self.from_queue = Some(self.queue.remove(0).track);
            return;
        }
        self.from_queue = None;
        if self.at + 1 < self.order.len() {
            self.at += 1;
        } else if self.repeat == Repeat::All && !self.order.is_empty() {
            self.at = 0;
        } else {
            self.status = Status::Stopped;
        }
    }

    pub fn previous(&mut self) {
        let restart = self.position_ms > RESTART_AFTER_MS;
        self.jump_to(0);
        if restart {
            return;
        }
        if self.from_queue.take().is_some() {
            return;
        }
        if self.at > 0 {
            self.at -= 1;
        } else if self.repeat == Repeat::All && !self.order.is_empty() {
            self.at = self.order.len() - 1;
        }
    }

    pub fn seek(&mut self, ms: u64) {
        if self.current().is_some() {
            self.jump_to(ms.min(self.duration_ms()));
        }
    }

    /// Moves the position by what the speaker says it is off by, without
    /// a jump: it follows the real audio rather than telling it.
    pub fn correct(&mut self, delta_ms: i64) {
        if self.playing() {
            let at = (self.position_ms as i64 + delta_ms).clamp(0, self.duration_ms() as i64);
            self.position_ms = at as u64;
        }
    }

    pub fn set_shuffle(&mut self, on: bool) {
        if on == self.shuffle {
            return;
        }
        self.shuffle = on;
        if on {
            self.reshuffle();
        } else if let Some(&index) = self.order.get(self.at) {
            self.order = (0..self.context.len()).collect();
            self.at = index;
        }
    }

    /// A new play order with the current track first, so shuffling never
    /// interrupts what is playing; seeded, so it repeats run to run.
    fn reshuffle(&mut self) {
        let Some(&current) = self.order.get(self.at) else {
            return;
        };
        self.shuffles += 1;
        let mut rest: Vec<usize> = (0..self.context.len()).filter(|&i| i != current).collect();
        let mut seed = self.shuffles.wrapping_mul(2_654_435_761) ^ self.context.len() as u32;
        for i in (1..rest.len()).rev() {
            seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            rest.swap(i, (seed >> 8) as usize % (i + 1));
        }
        self.order = std::iter::once(current).chain(rest).collect();
        self.at = 0;
    }

    pub fn cycle_repeat(&mut self) {
        self.repeat = self.repeat.next();
    }

    pub fn add_to_queue(&mut self, track: TrackId) {
        let id = self.next_queued;
        self.next_queued += 1;
        self.queue.push(Queued { id, track });
    }

    pub fn play_next(&mut self, track: TrackId) {
        let id = self.next_queued;
        self.next_queued += 1;
        self.queue.insert(0, Queued { id, track });
    }

    pub fn remove_queued(&mut self, id: u32) {
        self.queue.retain(|q| q.id != id);
    }

    pub fn clear_queue(&mut self) {
        self.queue.clear();
    }

    /// The context's tracks after the current one, in play order: what
    /// plays once the queue is empty.
    pub fn upcoming(&self, limit: usize) -> Vec<TrackId> {
        let mut out: Vec<TrackId> = self
            .order
            .iter()
            .skip(self.at + 1)
            .map(|&i| self.context[i])
            .collect();
        if self.repeat == Repeat::All {
            out.extend(
                self.order
                    .iter()
                    .take(self.at + 1)
                    .map(|&i| self.context[i]),
            );
        }
        out.truncate(limit);
        out
    }

    pub fn toggle_like(&mut self, track: TrackId) {
        if !self.liked.remove(&track) {
            self.liked.insert(track);
        }
    }

    pub fn set_volume(&mut self, volume: f32) {
        self.volume = volume.clamp(0.0, 1.0);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn album_player(start: usize) -> Player {
        let mut p = Player::default();
        p.play_context("Album", vec![101, 102, 103], start);
        p
    }

    #[test]
    fn a_track_end_advances_to_the_next_in_order() {
        let mut p = album_player(0);
        p.tick(library().duration(101));
        assert_eq!(p.current(), Some(102));
        assert_eq!(p.position_ms, 0);
        assert!(p.playing());
    }

    #[test]
    fn the_last_track_ends_the_context_with_repeat_off() {
        let mut p = album_player(2);
        p.tick(library().duration(103));
        assert_eq!(p.status, Status::Stopped);
        assert_eq!(p.current(), Some(103));
        assert_eq!(p.position_ms, 0);
    }

    #[test]
    fn play_after_the_end_takes_the_queue_then_starts_over() {
        let mut p = album_player(2);
        p.tick(library().duration(103));
        p.add_to_queue(305);
        p.toggle();
        assert_eq!((p.current(), p.playing()), (Some(305), true));
        p.tick(library().duration(305));
        assert_eq!(p.status, Status::Stopped);
        p.toggle();
        assert_eq!((p.current(), p.playing()), (Some(101), true));
    }

    #[test]
    fn repeat_all_wraps_and_repeat_one_replays() {
        let mut p = album_player(2);
        p.cycle_repeat();
        p.tick(library().duration(103));
        assert_eq!(p.current(), Some(101));
        p.cycle_repeat();
        assert_eq!(p.repeat, Repeat::One);
        p.tick(library().duration(101));
        assert_eq!(p.current(), Some(101));
        assert!(p.playing());
        // A manual skip still moves on under Repeat one.
        p.next();
        assert_eq!(p.current(), Some(102));
    }

    #[test]
    fn the_queue_plays_before_the_context_resumes() {
        let mut p = album_player(0);
        p.add_to_queue(305);
        p.play_next(204);
        p.tick(library().duration(101));
        assert_eq!(p.current(), Some(204));
        p.next();
        assert_eq!(p.current(), Some(305));
        p.next();
        assert_eq!(p.current(), Some(102));
        assert!(p.queue.is_empty());
    }

    #[test]
    fn shuffle_keeps_the_current_track_and_covers_every_track() {
        let mut p = Player::default();
        let tracks: Vec<TrackId> = (101..=107).collect();
        p.play_context("Album", tracks.clone(), 3);
        p.set_shuffle(true);
        assert_eq!(p.current(), Some(104));
        let mut seen = vec![104];
        seen.extend(p.upcoming(10));
        seen.sort_unstable();
        assert_eq!(seen, tracks);
        // Off again: the context order resumes after the current track.
        p.set_shuffle(false);
        assert_eq!(p.upcoming(1), vec![105]);
    }

    #[test]
    fn shuffle_is_deterministic() {
        let run = || {
            let mut p = Player::default();
            p.play_context("Album", (101..=107).collect(), 0);
            p.set_shuffle(true);
            p.upcoming(10)
        };
        assert_eq!(run(), run());
        assert_ne!(run(), (102..=107).collect::<Vec<_>>());
    }

    #[test]
    fn previous_restarts_late_and_steps_back_early() {
        let mut p = album_player(1);
        p.tick(5_000);
        p.previous();
        assert_eq!((p.current(), p.position_ms), (Some(102), 0));
        p.previous();
        assert_eq!(p.current(), Some(101));
    }

    #[test]
    fn pause_holds_time_and_seek_clamps() {
        let mut p = album_player(0);
        p.toggle();
        p.tick(10_000);
        assert_eq!(p.position_ms, 0);
        p.seek(u64::MAX);
        assert_eq!(p.position_ms, library().duration(101));
        p.set_volume(3.0);
        assert_eq!(p.volume, 1.0);
    }

    #[test]
    fn jumps_count_cues_and_time_and_corrections_do_not() {
        let mut p = album_player(1);
        let cue = p.cue;
        p.tick(1_000);
        p.correct(-400);
        assert_eq!((p.position_ms, p.cue), (600, cue));
        p.correct(i64::MAX / 2);
        assert_eq!(p.position_ms, p.duration_ms());
        p.seek(2_000);
        assert_eq!(p.cue, cue + 1);
        p.next();
        assert_eq!(p.cue, cue + 2);
        p.toggle();
        p.correct(1_000);
        assert_eq!(p.position_ms, 0, "a paused player holds its place");
    }

    #[test]
    fn play_with_nothing_current_starts_the_queue() {
        let mut p = Player::default();
        p.toggle();
        assert_eq!(p.status, Status::Stopped);
        p.add_to_queue(201);
        p.toggle();
        assert_eq!((p.current(), p.status), (Some(201), Status::Playing));
    }
}
