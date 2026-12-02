//! The playground's error log: every error a section raised, newest
//! first, with the surface that showed it.

use nsh_base::theme;
use nsh_core::prelude::*;

use crate::services::time::format_time;
use crate::store::locale;
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    text,
};

/// The most entries kept; older ones drop.
const KEEP: usize = 50;

/// One raised error.
#[derive(Clone, Debug, PartialEq)]
pub struct Entry {
    pub id: u64,
    pub at_ms: f64,
    pub code: SharedString,
    pub message: SharedString,
    /// The surface that handled it: "Banner", "Toast", "Inline"...
    pub surface: &'static str,
}

/// The log, newest first; a `Copy` handle the sections write through.
#[derive(Clone, Copy)]
pub struct Log {
    entries: Signal<Vec<Entry>>,
    next: Stored<u64>,
}

impl Log {
    pub fn new() -> Self {
        Self {
            entries: signal(Vec::new()),
            next: stored(0),
        }
    }

    /// Records an error that `surface` handled.
    pub fn record(
        &self,
        code: impl Into<SharedString>,
        message: impl Into<SharedString>,
        surface: &'static str,
    ) {
        let id = self.next.with(|n| {
            *n += 1;
            *n
        });
        let entry = Entry {
            id,
            at_ms: crate::services::time::now_ms(),
            code: code.into(),
            message: message.into(),
            surface,
        };
        self.entries.update(|all| {
            all.insert(0, entry);
            all.truncate(KEEP);
        });
    }

    pub fn clear(&self) {
        self.entries.set(Vec::new());
    }
}

/// The log's list and its Clear.
pub fn log_view(log: Log) -> impl IntoElement {
    let empty = move || log.entries.with(Vec::is_empty);
    view()
        .gap_3()
        .child(
            view()
                .flex_row()
                .items_center()
                .justify_between()
                .child(text::muted(move || {
                    let n = log.entries.with(Vec::len);
                    let unit = if n == 1 {
                        "errors.log.entry"
                    } else {
                        "errors.log.entries"
                    };
                    format!("{n} {}", locale::text(unit)())
                }))
                .child(button_with(
                    locale::text("errors.log.clear"),
                    ButtonVariant::Outline,
                    ButtonSize::Small,
                    empty,
                    None,
                    move || log.clear(),
                )),
        )
        .child(
            when(empty, || text::muted(locale::text("errors.log.empty"))).otherwise(move || {
                view()
                    .test_id("errors-log")
                    .rounded_md()
                    .border_1()
                    .border_color(move || theme().border)
                    .child(each(
                        log.entries,
                        |e: &Entry| e.id,
                        move |entry, _| row(entry),
                    ))
            }),
        )
}

fn row(entry: ReadSignal<Entry>) -> impl IntoElement {
    let e = entry.get_untracked();
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap_x_3()
        .gap_y_1()
        .px_3()
        .py_2()
        .border_b_1()
        .border_color(move || theme().border)
        .child(
            text(format_time(e.at_ms))
                .text_xs()
                .tabular_nums()
                .text_color(move || theme().muted_foreground),
        )
        .child(text::code(e.code.clone()))
        .child(text(e.message.clone()).text_sm().flex_1().min_w(px(160.0)))
        .child(crate::ui::layout::badge(
            surface_label(e.surface),
            crate::ui::layout::BadgeTone::Neutral,
        ))
}

/// A surface's name as the log's badge shows it, in the app's language.
fn surface_label(surface: &'static str) -> impl Fn() -> String {
    let key = match surface {
        "Banner" => Some("errors.surface.banner"),
        "Toast" => Some("errors.surface.toast"),
        "Inline" => Some("errors.surface.inline"),
        "Boundary" => Some("errors.surface.boundary"),
        "Render error page" => Some("errors.surface.render"),
        "Offline banner" => Some("errors.surface.offline"),
        "Crash report" => Some("errors.surface.crash"),
        _ => None,
    };
    move || key.map_or_else(|| surface.to_owned(), |key| locale::text(key)())
}
