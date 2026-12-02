//! The system widgets page: the controls panel, the widget board and the
//! menu bar preview, all driven by one tick a second on the app clock.

use std::time::Duration;

use nsh_base::theme;
use nsh_core::prelude::*;

use super::board::widget_board;
use super::catalog::{Board, load_board, save_board};
use super::controls::controls_panel;
use super::floaters::floaters_section;
use super::gated::{Gated, bluetooth_remembered, remember_bluetooth};
use super::menubar::menubar_preview;
use super::metrics::Metrics;
use super::platform::Platform;
use super::source::{Capability, Control, Simulated, SystemOp, SystemSource, SystemState};
use crate::native::system::metrics::Sampler;
use crate::ui;

/// The page's shared state: every part takes this handle.
#[derive(Clone, Copy)]
pub(crate) struct System {
    /// The source's values, read back after every change and tick.
    pub state: Signal<SystemState>,
    source: Stored<Box<dyn SystemSource>>,
    pub metrics: Signal<Metrics>,
    /// The machine's metrics thread; `None` keeps them simulated.
    sampler: Stored<Option<Sampler>>,
    /// The app clock's wall time, in Unix milliseconds.
    pub now_ms: Signal<f64>,
    pub board: Signal<Board>,
    /// The rows a system prompt gates, which change once it is answered.
    pub gated: Signal<Gated>,
}

impl System {
    /// Asks the source for `op`, then shows what it holds; a refusal is
    /// reported, and the panel shows the value that stayed.
    pub(crate) fn apply(self, op: SystemOp) {
        if let Err(error) = self.source.with(|s| s.apply(op)) {
            ui::toast::notify(error);
        }
        self.sync();
    }

    /// The user's go-ahead to read `control` (raising the system's prompt);
    /// the Bluetooth choice is remembered for the next visit.
    pub(crate) fn allow(self, control: Control) {
        self.source.with(|s| s.allow(control));
        if control == Control::Bluetooth {
            remember_bluetooth();
        }
        self.sync();
    }

    /// Shows what the source holds now.
    fn sync(self) {
        self.state.set(self.source.with(|s| s.read()));
        let gated = self.source.with(|s| Gated::of(&**s));
        if self.gated.with_untracked(|g| *g != gated) {
            self.gated.set(gated);
        }
    }

    pub(crate) fn capability(self, control: Control) -> Capability {
        self.source.with(|s| s.capability(control))
    }

    pub(crate) fn hint(self, control: Control) -> Option<&'static str> {
        self.source.with(|s| s.hint(control))
    }

    pub(crate) fn source_name(self) -> &'static str {
        self.source.with(|s| s.name())
    }

    fn source_note(self) -> &'static str {
        self.source.with(|s| s.note())
    }

    /// Changes the board and saves it.
    pub(crate) fn edit_board(self, f: impl FnOnce(&mut Board)) {
        self.board.update(f);
        self.board.with_untracked(save_board);
    }

    /// One second passed on the app clock.
    fn tick(self) {
        self.now_ms.set(nsh_core::time::unix_ms());
        self.source.with(|s| s.tick(1.0));
        self.sync();
        self.sampler
            .with(|sampler| self.metrics.update(|m| m.tick(sampler.as_ref())));
    }
}

/// The page.
pub fn system_page() -> impl IntoElement {
    let mut source: Box<dyn SystemSource> = match Platform::here() {
        Some(platform) => Box::new(platform),
        None => Box::new(Simulated::new()),
    };
    if bluetooth_remembered() {
        source.allow(Control::Bluetooth);
    }
    // The machine's metrics only where its controls are read too: tests
    // stay simulated.
    let sampler = (!crate::services::system::simulated_for_process())
        .then(Sampler::start)
        .flatten();
    let metrics = if sampler.is_some() {
        Metrics::live()
    } else {
        Metrics::new()
    };
    let initial = source.read();
    let gated = Gated::of(&*source);
    let sys = System {
        state: signal(initial),
        source: stored(source),
        metrics: signal(metrics),
        sampler: stored(sampler),
        now_ms: signal(nsh_core::time::unix_ms()),
        board: signal(load_board()),
        gated: signal(gated),
    };
    // One tick a second, on the engine's clock: a manual clock in tests
    // moves it; leaving the page stops it.
    set_interval(Duration::from_secs(1), move || sys.tick());
    view()
        .flex_1()
        .bg(move || theme().background)
        .child(
            ui::layout::page_scroll(0.0).test_id("system-scroll").child(
                ui::layout::page_body()
                    .child(ui::text::page_intro(
                        "System widgets",
                        "Battery, volume and brightness controls and desktop-style widgets.",
                    ))
                    .child(ui::layout::section(
                        "Controls",
                        view()
                            .flex_col()
                            .gap_2()
                            .child(ui::text::muted(sys.source_note()))
                            .child(view().max_w(px(560.0)).child(controls_panel(sys))),
                    ))
                    .child(ui::layout::section(
                        "Widgets",
                        view()
                            .flex_col()
                            .gap_2()
                            .child(ui::text::muted(
                                "Add, remove, reorder and resize widgets; the board is saved for your next visit.",
                            ))
                            .child(widget_board(sys)),
                    ))
                    .child(ui::layout::section("Floaters", floaters_section(sys)))
                    .child(ui::layout::section(
                        "Menu bar",
                        view()
                            .flex_col()
                            .gap_2()
                            .child(ui::text::muted(
                                "A preview of a menu bar status item: press it for the CPU and memory charts.",
                            ))
                            .child(menubar_preview(sys)),
                    )),
            ),
        )
}
