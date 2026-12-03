use std::time::Duration;

use nsh_base::theme;
use nsh_core::prelude::*;

use super::board::widget_board;
use super::catalog::{Board, load_board, save_board};
use super::controls::{controls_panel, words};
use super::floaters::floaters_section;
use super::gated::{Gated, bluetooth_remembered, remember_bluetooth};
use super::menubar::menubar_preview;
use super::metrics::Metrics;
use super::platform::Platform;
use super::source::{Capability, Control, Simulated, SystemOp, SystemSource, SystemState};
use crate::native::system::metrics::Sampler;
use crate::store::locale;
use crate::ui;

#[derive(Clone, Copy)]
pub(crate) struct System {
    pub state: Signal<SystemState>,
    source: Stored<Box<dyn SystemSource>>,
    pub metrics: Signal<Metrics>,
    sampler: Stored<Option<Sampler>>,
    pub now_ms: Signal<f64>,
    pub board: Signal<Board>,
    pub gated: Signal<Gated>,
}

impl System {
    pub(crate) fn apply(self, op: SystemOp) {
        if let Err(error) = self.source.with(|s| s.apply(op)) {
            ui::toast::notify(error);
        }
        self.sync();
    }

    pub(crate) fn allow(self, control: Control) {
        self.source.with(|s| s.allow(control));
        if control == Control::Bluetooth {
            remember_bluetooth();
        }
        self.sync();
    }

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

    pub(crate) fn edit_board(self, f: impl FnOnce(&mut Board)) {
        self.board.update(f);
        self.board.with_untracked(save_board);
    }

    fn tick(self) {
        self.now_ms.set(nsh_core::time::unix_ms());
        self.source.with(|s| s.tick(1.0));
        self.sync();
        self.sampler
            .with(|sampler| self.metrics.update(|m| m.tick(sampler.as_ref())));
    }
}

pub fn system_page() -> impl IntoElement {
    let mut source: Box<dyn SystemSource> = match Platform::here() {
        Some(platform) => Box::new(platform),
        None => Box::new(Simulated::new()),
    };
    if bluetooth_remembered() {
        source.allow(Control::Bluetooth);
    }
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
    set_interval(Duration::from_secs(1), move || sys.tick());
    view().flex_1().bg(move || theme().background).child(
        ui::layout::page_scroll(0.0).test_id("system-scroll").child(
            ui::layout::page_body()
                .child(ui::text::page_intro(
                    locale::text("system.title"),
                    locale::text("system.summary"),
                ))
                .child(ui::layout::section(
                    locale::text("system.section.controls"),
                    view()
                        .flex_col()
                        .gap_2()
                        .child(ui::text::muted(move || words(sys.source_note())))
                        .child(view().max_w(px(560.0)).child(controls_panel(sys))),
                ))
                .child(ui::layout::section(
                    locale::text("system.section.widgets"),
                    view()
                        .flex_col()
                        .gap_2()
                        .child(ui::text::muted(locale::text("system.widgets_note")))
                        .child(widget_board(sys)),
                ))
                .child(ui::layout::section(
                    locale::text("system.section.floaters"),
                    floaters_section(sys),
                ))
                .child(ui::layout::section(
                    locale::text("system.section.menu_bar"),
                    view()
                        .flex_col()
                        .gap_2()
                        .child(ui::text::muted(locale::text("system.menu_bar_note")))
                        .child(menubar_preview(sys)),
                )),
        ),
    )
}
