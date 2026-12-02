//! The error playground's layout: one section per surface, each saying in
//! one line what handles it, then the log of everything raised.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::async_ops::{retry, timeout};
use super::boundary::boundary;
use super::crash::crash;
use super::fs::fs_error;
use super::log::{Log, log_view};
use super::render::{guarded, render_trigger};
use super::structured::{offline, offline_banner, structured};
use super::surfaces::{banner, inline, toasts};
use crate::store::locale;
use crate::ui::{layout, text};

/// The page, under the boundary that shows its render-error state.
pub fn errors_page() -> impl IntoElement {
    let log = Log::new();
    let is_offline = signal(false);
    let broken = signal(false);
    view()
        .flex_1()
        .bg(move || theme().background)
        .child(guarded(log, broken, move || {
            body(log, is_offline, broken).into_element()
        }))
}

fn body(log: Log, is_offline: Signal<bool>, broken: Signal<bool>) -> impl IntoElement {
    view().flex_1().child(
        layout::page_scroll(0.0).child(
            layout::page_body()
                .child(text::page_intro(
                    locale::text("errors.title"),
                    locale::text("errors.summary"),
                ))
                .child(offline_banner(is_offline))
                .child(section(
                    "errors.banner.title",
                    "errors.banner.note",
                    banner(log),
                ))
                .child(section(
                    "errors.toasts.title",
                    "errors.toasts.note",
                    toasts(log),
                ))
                .child(section(
                    "errors.fields.title",
                    "errors.fields.note",
                    inline(log),
                ))
                .child(section(
                    "errors.boundary.title",
                    "errors.boundary.note",
                    boundary(log),
                ))
                .child(section(
                    "errors.render.title",
                    "errors.render.note",
                    render_trigger(broken),
                ))
                .child(section("errors.fs.title", "errors.fs.note", fs_error(log)))
                .child(section(
                    "errors.retry.title",
                    "errors.retry.note",
                    retry(log),
                ))
                .child(section(
                    "errors.timeout.title",
                    "errors.timeout.note",
                    timeout(log),
                ))
                .child(section(
                    "errors.offline.title",
                    "errors.offline.note",
                    offline(is_offline, log),
                ))
                .child(section(
                    "errors.crash.title",
                    "errors.crash.note",
                    crash(log),
                ))
                .child(section(
                    "errors.structured.title",
                    "errors.structured.note",
                    structured(log),
                ))
                .child(section(
                    "errors.log.title",
                    "errors.log.note",
                    log_view(log),
                )),
        ),
    )
}

/// A section: its title, the one line on what handles it, its card (both
/// given as string keys).
fn section(
    title: &'static str,
    handled_by: &'static str,
    content: impl IntoElement,
) -> impl IntoElement {
    view()
        .gap_2()
        .child(
            view()
                .gap_0p5()
                .child(text::section_title(locale::text(title)))
                .child(text::muted(locale::text(handled_by))),
        )
        .child(layout::card().child(content))
}
