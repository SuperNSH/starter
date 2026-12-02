//! The tour's content and its pure parts: the steps, the step machine,
//! and the geometry of the spotlight and the callout.

/// One stop of the tour: the target it spotlights and what it says.
pub struct Step {
    /// The target's index in [`TARGETS`].
    pub target: usize,
    pub title: &'static str,
    pub body: &'static str,
}

/// The demo's targets, by test id, in page order.
pub const TARGETS: [&str; 6] = [
    "tutorial-search",
    "tutorial-range",
    "tutorial-metrics",
    "tutorial-chart",
    "tutorial-filters",
    "tutorial-restart",
];

/// The tour, in order.
pub const STEPS: [Step; 6] = [
    Step {
        target: 0,
        title: "Search everything",
        body: "Type a customer, an order or a metric name to jump straight to it.",
    },
    Step {
        target: 1,
        title: "Pick a time range",
        body: "Every number and chart on the page follows the range chosen here.",
    },
    Step {
        target: 2,
        title: "Read the headline numbers",
        body: "Each card shows a total and its change against the previous range.",
    },
    Step {
        target: 3,
        title: "Spot the trend",
        body: "Bars are days of the range; the tallest one is your best day.",
    },
    Step {
        target: 4,
        title: "Narrow it down",
        body: "Filters apply to the whole dashboard; Export saves what you see.",
    },
    Step {
        target: 5,
        title: "Come back any time",
        body: "Restart the tour from here whenever you want a refresher.",
    },
];

/// Where the tour is: a step index, saturating at both ends.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Progress {
    pub at: usize,
    pub total: usize,
}

impl Progress {
    pub fn start(total: usize) -> Self {
        Self { at: 0, total }
    }

    pub fn is_first(&self) -> bool {
        self.at == 0
    }

    pub fn is_last(&self) -> bool {
        self.at + 1 >= self.total
    }

    /// The next step, `None` past the last (the tour ends).
    pub fn next(self) -> Option<Self> {
        (!self.is_last()).then_some(Self {
            at: self.at + 1,
            ..self
        })
    }

    /// The step before, staying on the first.
    pub fn back(self) -> Self {
        Self {
            at: self.at.saturating_sub(1),
            ..self
        }
    }

    /// "Step 2 of 6".
    pub fn label(&self) -> String {
        format!("Step {} of {}", self.at + 1, self.total)
    }
}

/// A rectangle in the overlay's points.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Rect {
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
}

impl Rect {
    pub fn bottom(&self) -> f32 {
        self.y + self.h
    }

    pub fn right(&self) -> f32 {
        self.x + self.w
    }
}

/// The spotlight's hole: the target grown by `pad`, kept inside the
/// `w` × `h` overlay.
pub fn cutout(target: Rect, pad: f32, w: f32, h: f32) -> Rect {
    let x = (target.x - pad).max(0.0);
    let y = (target.y - pad).max(0.0);
    let right = (target.right() + pad).min(w);
    let bottom = (target.bottom() + pad).min(h);
    Rect {
        x,
        y,
        w: (right - x).max(0.0),
        h: (bottom - y).max(0.0),
    }
}

/// The four dim bands around `hole` that cover the rest of the overlay:
/// above, below, left of and right of it.
pub fn bands(hole: Rect, w: f32, h: f32) -> [Rect; 4] {
    [
        Rect {
            x: 0.0,
            y: 0.0,
            w,
            h: hole.y,
        },
        Rect {
            x: 0.0,
            y: hole.bottom(),
            w,
            h: (h - hole.bottom()).max(0.0),
        },
        Rect {
            x: 0.0,
            y: hole.y,
            w: hole.x,
            h: hole.h,
        },
        Rect {
            x: hole.right(),
            y: hole.y,
            w: (w - hole.right()).max(0.0),
            h: hole.h,
        },
    ]
}

/// The callout's top left: below the hole when it fits, else above it,
/// else over the bottom of the overlay; centered on the hole and kept
/// `margin` inside the overlay's sides.
pub fn place_card(hole: Rect, card_w: f32, card_h: f32, w: f32, h: f32, margin: f32) -> (f32, f32) {
    let gap = 12.0;
    let x = (hole.x + hole.w / 2.0 - card_w / 2.0)
        .min(w - card_w - margin)
        .max(margin);
    let y = if hole.bottom() + gap + card_h <= h - margin {
        hole.bottom() + gap
    } else if hole.y - gap - card_h >= margin {
        hole.y - gap - card_h
    } else {
        (h - card_h - margin).max(margin)
    };
    (x, y)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn progress_saturates_and_ends_after_the_last() {
        let p = Progress::start(2);
        assert!(p.is_first() && p.back() == p);
        let last = p.next().unwrap();
        assert!(last.is_last());
        assert_eq!(last.label(), "Step 2 of 2");
        assert_eq!(last.next(), None);
    }

    #[test]
    fn every_step_names_a_target() {
        assert!(STEPS.iter().all(|s| s.target < TARGETS.len()));
    }

    #[test]
    fn the_cutout_pads_the_target_inside_the_overlay() {
        let target = Rect {
            x: 2.0,
            y: 50.0,
            w: 100.0,
            h: 20.0,
        };
        assert_eq!(
            cutout(target, 8.0, 104.0, 400.0),
            Rect {
                x: 0.0,
                y: 42.0,
                w: 104.0,
                h: 36.0
            }
        );
    }

    #[test]
    fn the_bands_tile_the_overlay_around_the_hole() {
        let hole = Rect {
            x: 10.0,
            y: 20.0,
            w: 30.0,
            h: 40.0,
        };
        let area: f32 = bands(hole, 100.0, 200.0).iter().map(|r| r.w * r.h).sum();
        assert_eq!(area + hole.w * hole.h, 100.0 * 200.0);
    }

    #[test]
    fn the_card_goes_below_then_above_then_inside() {
        let low = Rect {
            x: 0.0,
            y: 700.0,
            w: 50.0,
            h: 40.0,
        };
        let (x, y) = place_card(low, 300.0, 150.0, 390.0, 800.0, 16.0);
        assert_eq!(x, 16.0, "kept inside the left edge");
        assert_eq!(y, 700.0 - 12.0 - 150.0, "above: no room below");
        let high = Rect {
            x: 100.0,
            y: 10.0,
            w: 50.0,
            h: 40.0,
        };
        assert_eq!(
            place_card(high, 300.0, 150.0, 1000.0, 800.0, 16.0),
            (16.0, 62.0)
        );
        let tall = Rect {
            x: 0.0,
            y: 100.0,
            w: 50.0,
            h: 600.0,
        };
        assert_eq!(place_card(tall, 300.0, 150.0, 390.0, 800.0, 16.0).1, 634.0);
    }
}
