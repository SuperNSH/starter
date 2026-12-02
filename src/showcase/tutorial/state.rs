//! The tour's state: which step is up, where its target is on the
//! overlay, and whether the user asked not to see the tour again.

use nsh_core::prelude::*;
use rust_i18n::t;

use super::tour::{Progress, Rect, STEPS};

/// "Don't show again": the page's signal, saved to the config as it flips
/// (`AppConfig::tutorial_dismissed`) and read back on the first visit.
#[derive(Clone, Copy, Default, PartialEq)]
pub struct TourOptOut(pub bool);

/// The tour, a `Copy` handle over the page's signals and refs.
#[derive(Clone, Copy)]
pub struct Tour {
    /// The step that is up; `None` while the tour is closed.
    pub progress: Signal<Option<Progress>>,
    /// The current target in the overlay's points, once measured.
    pub spot: Signal<Option<Rect>>,
    /// The overlay's size.
    pub size: Signal<(f32, f32)>,
    pub opt_out: Signal<TourOptOut>,
    pub targets: [ElementRef; 6],
    /// The overlay's frame, which measurements are taken against.
    pub root: ElementRef,
}

impl Tour {
    pub fn new() -> Self {
        Self {
            progress: signal(None),
            spot: signal(None),
            size: signal((0.0, 0.0)),
            opt_out: {
                let opt_out = global::<TourOptOut>();
                if !opt_out.get_untracked().0 && crate::store::config::peek().tutorial_dismissed {
                    opt_out.set(TourOptOut(true));
                }
                opt_out
            },
            targets: std::array::from_fn(|_| element_ref()),
            root: element_ref(),
        }
    }

    /// Starts from the first step.
    pub fn start(&self) {
        self.go(Progress::start(STEPS.len()));
    }

    /// Starts the tour on the page's first layout unless the user opted out.
    pub fn start_unless_opted_out(&self) {
        if !self.opt_out.get_untracked().0 && self.progress.get_untracked().is_none() {
            self.start();
        }
    }

    pub fn next(&self) {
        match self.progress.get_untracked().map(Progress::next) {
            Some(Some(next)) => self.go(next),
            Some(None) => self.close("tutorial.announce.finished"),
            None => {}
        }
    }

    pub fn back(&self) {
        if let Some(p) = self.progress.get_untracked() {
            self.go(p.back());
        }
    }

    /// Closes the tour (Skip, Escape, Finish) and says so: `why` is the
    /// announcement's string key.
    pub fn close(&self, why: &'static str) {
        if self.progress.get_untracked().is_some() {
            self.progress.set(None);
            self.spot.set(None);
            announce_for_accessibility(t!(why).to_string());
        }
    }

    fn go(&self, progress: Progress) {
        let step = &STEPS[progress.at];
        self.progress.set(Some(progress));
        self.spot.set(None);
        announce_for_accessibility(format!(
            "{}. {}: {}",
            progress.label(),
            t!(step.title),
            t!(step.body)
        ));
        // The target comes into view first; its new place is measured
        // after (and again as the scroll moves it).
        self.targets[step.target].reveal(
            RevealOptions::default()
                .vertical(ScrollAlignment::Center)
                .animated(!reduce_motion()),
        );
        self.measure();
    }

    /// Measures the current target against the overlay.
    pub fn measure(&self) {
        let Some(progress) = self.progress.get_untracked() else {
            return;
        };
        let target = self.targets[STEPS[progress.at].target];
        let (root, spot, current) = (self.root, self.spot, self.progress);
        spawn(async move {
            let (Some(at), Some(origin)) = (target.measure().await, root.measure().await) else {
                return;
            };
            // A late answer for a step the user already left is dropped.
            if current.get_untracked() != Some(progress) {
                return;
            }
            spot.set(Some(Rect {
                x: at.page.x.0 - origin.page.x.0,
                y: at.page.y.0 - origin.page.y.0,
                w: at.frame.size.width.0,
                h: at.frame.size.height.0,
            }));
        });
    }
}
