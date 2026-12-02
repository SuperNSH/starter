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
                    "Error playground",
                    "Raise every kind of error and watch each surface handle it.",
                ))
                .child(offline_banner(is_offline))
                .child(section(
                    "App error banner",
                    "store::errors queues it; the shell's banner shows the newest.",
                    banner(log),
                ))
                .child(section(
                    "Toasts",
                    "Brief failures the user can ignore: ui::toast, gone in 5 s.",
                    toasts(log),
                ))
                .child(section(
                    "Field validation",
                    "Errors stay next to their field, quiet until the first submit.",
                    inline(log),
                ))
                .child(section(
                    "Error boundary",
                    "catch_error swaps a panicking part for a fallback with Reset.",
                    boundary(log),
                ))
                .child(section(
                    "Render error",
                    "A panic outside every inner boundary: the page's own swaps it whole.",
                    render_trigger(broken),
                ))
                .child(section(
                    "Filesystem error",
                    "A failed read becomes an AppError caused by the OS error.",
                    fs_error(log),
                ))
                .child(section(
                    "Retry with backoff",
                    "The load retries by itself at 0.5, 1 and 2 s, then offers Retry.",
                    retry(log),
                ))
                .child(section(
                    "Timeout",
                    "A call raced against a deadline reports the timeout inline.",
                    timeout(log),
                ))
                .child(section(
                    "Offline",
                    "A banner at the page's top while offline; actions say why they wait.",
                    offline(is_offline, log),
                ))
                .child(section(
                    "Crash report",
                    "A panic on a background thread: the panic hook writes a report.",
                    crash(log),
                ))
                .child(section(
                    "Structured error",
                    "An AppError with its code, context and causes, raised to the banner.",
                    structured(log),
                ))
                .child(section(
                    "Error log",
                    "Everything this page raised, newest first.",
                    log_view(log),
                )),
        ),
    )
}

/// A section: its title, the one line on what handles it, its card.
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
                .child(text::section_title(title))
                .child(text::muted(handled_by)),
        )
        .child(layout::card().child(content))
}
