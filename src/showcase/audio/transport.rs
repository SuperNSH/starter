//! The clip player's state: the playhead, the selection and loop, and the
//! window of the clip the waveform shows. Plain data; time moves through
//! [`Transport::advance`], called from the app clock, and
//! [`Transport::follow`], when the speaker reports where it is.

/// The furthest the waveform zooms in, as a multiple of the whole clip.
pub const MAX_ZOOM: f64 = 64.0;
/// A selection shorter than this is a tap, not a region.
const MIN_SELECTION: f64 = 0.02;

#[derive(Clone, Debug, PartialEq)]
pub struct Transport {
    pub duration: f64,
    pub position: f64,
    pub playing: bool,
    pub selection: Option<(f64, f64)>,
    pub looping: bool,
    pub zoom: f64,
    pub view_start: f64,
    /// Counts the playhead's jumps (seek, stop, a loop's wrap), which the
    /// speaker follows with a seek of its own.
    pub cue: u32,
}

impl Transport {
    pub fn new(duration: f64) -> Self {
        Self {
            duration,
            position: 0.0,
            playing: false,
            selection: None,
            looping: false,
            zoom: 1.0,
            view_start: 0.0,
            cue: 0,
        }
    }

    /// The loop's bounds when looping is on.
    fn loop_region(&self) -> Option<(f64, f64)> {
        self.selection.filter(|_| self.looping)
    }

    pub fn advance(&mut self, seconds: f64) {
        if !self.playing {
            return;
        }
        self.position += seconds;
        if let Some((a, b)) = self.loop_region() {
            if self.position >= b {
                self.jump_to(a + (self.position - b) % (b - a));
            }
        } else if self.position >= self.duration {
            self.position = self.duration;
            self.playing = false;
        }
        self.follow_view();
    }

    pub fn play(&mut self) {
        match self.loop_region() {
            Some((a, b)) if self.position < a || self.position >= b => self.jump_to(a),
            None if self.position >= self.duration => self.jump_to(0.0),
            _ => {}
        }
        self.playing = true;
    }

    fn jump_to(&mut self, t: f64) {
        self.position = t;
        self.cue = self.cue.wrapping_add(1);
    }

    /// The speaker is at `t`: the playhead goes there without a jump.
    pub fn follow(&mut self, t: f64) {
        if self.playing {
            self.position = t.clamp(0.0, self.duration);
            self.follow_view();
        }
    }

    /// The speaker played to the clip's end.
    pub fn ended(&mut self) {
        if self.playing && self.loop_region().is_none() {
            self.position = self.duration;
            self.playing = false;
        }
    }

    pub fn toggle(&mut self) {
        if self.playing {
            self.playing = false;
        } else {
            self.play();
        }
    }

    /// Stops and returns to the loop's start, or the clip's.
    pub fn stop(&mut self) {
        self.playing = false;
        self.jump_to(self.loop_region().map_or(0.0, |(a, _)| a));
        self.follow_view();
    }

    pub fn seek(&mut self, t: f64) {
        self.jump_to(t.clamp(0.0, self.duration));
    }

    /// A region between two times, in either order; too short clears it.
    pub fn select(&mut self, a: f64, b: f64) {
        let (a, b) = (a.min(b).max(0.0), a.max(b).min(self.duration));
        if b - a < MIN_SELECTION {
            self.clear_selection();
        } else {
            self.selection = Some((a, b));
        }
    }

    pub fn clear_selection(&mut self) {
        self.selection = None;
        self.looping = false;
    }

    pub fn set_looping(&mut self, on: bool) {
        self.looping = on && self.selection.is_some();
    }

    pub fn visible(&self) -> f64 {
        self.duration / self.zoom
    }

    /// Zooms by `factor`, keeping the time at `anchor` where it is on
    /// screen.
    pub fn zoom_by(&mut self, factor: f64, anchor: f64) {
        let fraction = (anchor - self.view_start) / self.visible();
        self.zoom = (self.zoom * factor).clamp(1.0, MAX_ZOOM);
        self.scroll_to(anchor - fraction * self.visible());
    }

    pub fn fit(&mut self) {
        self.zoom = 1.0;
        self.view_start = 0.0;
    }

    pub fn zoom_to_selection(&mut self) {
        if let Some((a, b)) = self.selection {
            self.zoom = (self.duration / ((b - a) * 1.1)).clamp(1.0, MAX_ZOOM);
            self.scroll_to((a + b) / 2.0 - self.visible() / 2.0);
        }
    }

    pub fn scroll_to(&mut self, start: f64) {
        self.view_start = start.clamp(0.0, (self.duration - self.visible()).max(0.0));
    }

    /// While playing, pages the window on when the playhead leaves it.
    fn follow_view(&mut self) {
        let end = self.view_start + self.visible();
        if self.position < self.view_start || self.position > end {
            self.scroll_to(self.position);
        }
    }

    /// The time under `x` of a waveform `width` wide.
    pub fn time_at(&self, x: f32, width: f32) -> f64 {
        let f = (x / width.max(1.0)).clamp(0.0, 1.0) as f64;
        self.view_start + f * self.visible()
    }

    /// Where `t` falls on a waveform `width` wide (may be off either edge).
    pub fn x_of(&self, t: f64, width: f32) -> f32 {
        ((t - self.view_start) / self.visible()) as f32 * width
    }
}

/// `s.cc` seconds, or `m:ss.cc` past a minute.
pub fn format_seconds(t: f64) -> String {
    let cs = (t * 100.0).round() as u64;
    let (m, s, c) = (cs / 6000, cs / 100 % 60, cs % 100);
    if m > 0 {
        format!("{m}:{s:02}.{c:02}")
    } else {
        format!("{s}.{c:02} s")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn playing_runs_to_the_end_and_stops() {
        let mut t = Transport::new(6.0);
        t.play();
        t.advance(5.0);
        assert!(t.playing);
        t.advance(2.0);
        assert_eq!((t.position, t.playing), (6.0, false));
        t.play();
        assert_eq!(t.position, 0.0, "play at the end restarts");
    }

    #[test]
    fn a_loop_wraps_inside_the_selection() {
        let mut t = Transport::new(6.0);
        t.select(3.0, 1.0);
        assert_eq!(t.selection, Some((1.0, 3.0)));
        t.set_looping(true);
        t.play();
        assert_eq!(t.position, 1.0, "play jumps into the loop");
        t.advance(2.5);
        assert!((t.position - 1.5).abs() < 1e-9);
        t.stop();
        assert_eq!(t.position, 1.0);
    }

    #[test]
    fn a_tiny_selection_clears_and_turns_the_loop_off() {
        let mut t = Transport::new(6.0);
        t.select(1.0, 2.0);
        t.set_looping(true);
        t.select(2.0, 2.01);
        assert_eq!((t.selection, t.looping), (None, false));
        t.set_looping(true);
        assert!(!t.looping, "no loop without a selection");
    }

    #[test]
    fn zoom_keeps_the_anchor_in_place_and_clamps() {
        let mut t = Transport::new(8.0);
        t.zoom_by(4.0, 6.0);
        assert_eq!(t.visible(), 2.0);
        assert!((t.x_of(6.0, 100.0) - 75.0).abs() < 1e-3);
        t.zoom_by(1000.0, 6.0);
        assert_eq!(t.zoom, MAX_ZOOM);
        t.zoom_by(0.0001, 0.0);
        assert_eq!((t.zoom, t.view_start), (1.0, 0.0));
    }

    #[test]
    fn the_window_follows_the_playhead() {
        let mut t = Transport::new(8.0);
        t.zoom_by(4.0, 0.0);
        t.play();
        t.advance(2.5);
        assert_eq!(t.view_start, 2.5);
        assert_eq!(t.time_at(0.0, 200.0), 2.5);
    }

    #[test]
    fn jumps_count_cues_and_the_speaker_moves_the_playhead_quietly() {
        let mut t = Transport::new(6.0);
        t.play();
        t.advance(1.0);
        assert_eq!(t.cue, 0);
        t.follow(1.4);
        assert_eq!((t.position, t.cue), (1.4, 0));
        t.seek(2.0);
        assert_eq!(t.cue, 1);
        t.select(2.0, 3.0);
        t.set_looping(true);
        t.advance(1.5);
        assert_eq!(t.cue, 2, "the loop's wrap is a jump");
        t.ended();
        assert!(t.playing, "a loop never ends");
        t.clear_selection();
        t.ended();
        assert_eq!((t.position, t.playing), (6.0, false));
        t.follow(1.0);
        assert_eq!(t.position, 6.0, "a stopped playhead stays");
    }

    #[test]
    fn times_format_compactly() {
        assert_eq!(format_seconds(1.234), "1.23 s");
        assert_eq!(format_seconds(61.5), "1:01.50");
    }
}
