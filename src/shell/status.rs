//! The status bar at the bottom of the desktop shell: the app and the route
//! on top, then running tasks, unread notifications, connectivity, who is
//! signed in, what runs degraded, the lifecycle phase and the latest error.
//! Narrow windows keep the counts, the link and the error. Phones leave the
//! room to the tab bar.

use nsh_base::theme;
use nsh_core::{LiveRegion, prelude::*};

// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use crate::store::{
    errors,
    hotkey::{self, HotkeyStatus},
    inbox, lifecycle, locale, nav, session,
    tasks::{self, TaskState},
};

/// The bar's height above the safe area: a line of small text, its pads
/// and its border.
pub const HEIGHT: f32 = 25.0;

/// Below this window width the bar shows its compact set.
const WIDE: f32 = 1000.0;

/// How many tracked tasks are running. Tracked.
pub fn running_tasks() -> usize {
    tasks::tasks().with(|log| {
        log.0
            .iter()
            .filter(|task| task.state == TaskState::Running)
            .count()
    })
}

/// What runs below what the app asks for, if anything: a refused global
/// shortcut, or a notification the system did not show. Tracked.
pub fn degraded_note() -> Option<String> {
    locale::app_locale();
    let (key, status) = hotkey::status();
    if status == HotkeyStatus::Refused {
        return Some(t!("shell.status.degraded_hotkey", key = key).to_string());
    }
    let in_app_only = inbox::entries()
        .first()
        .is_some_and(|entry| !entry.shown_by_system);
    in_app_only.then(|| t!("shell.status.degraded_notifications").to_string())
}

/// The newest error's line, empty while there is none. Tracked.
fn error_line() -> String {
    locale::app_locale();
    errors::errors().with(|queue| {
        queue.0.last().map_or_else(String::new, |error| {
            t!("shell.status.error", message = error.message.as_ref()).to_string()
        })
    })
}

/// One small muted segment of the bar.
fn segment(id: &str, value: impl Fn() -> String + 'static) -> impl IntoElement {
    view().test_id(id).child(
        text(value)
            .text_xs()
            .number_of_lines(1)
            .text_color(move || theme().muted_foreground),
    )
}

pub fn status_bar() -> impl IntoElement {
    // macOS: the window's title bar material behind the row, as AppKit's
    // own bars; elsewhere the card fill.
    let material = crate::native::kit::native_material("titlebar");
    let native = material.is_some();
    let wide = move || window().width >= px(WIDE);
    view()
        .children(material)
        .flex_row()
        .items_center()
        .gap_3()
        .px_3()
        .py_1()
        // A plus, not a bare inset: where the inset is 0 (desktops, the
        // web) a bare one replaces the row's own 4-point bottom pad and
        // the label sat cropped at the viewport edge.
        .pb_safe_area_plus(px(4.0))
        .border_t_1()
        .border_color(move || theme().border)
        .when(!native, |bar| bar.bg(move || theme().card))
        .child(when(wide, || {
            view()
                .flex_row()
                .gap_3()
                .child(segment("status-app", || t!("app.name").to_string()))
                .child(segment("status-route", || {
                    nav::current().title().to_string()
                }))
        }))
        .child(segment("status-tasks", || {
            locale::app_locale();
            t!("shell.status.tasks", count = running_tasks()).to_string()
        }))
        .child(segment("status-unread", || {
            locale::app_locale();
            t!("shell.status.unread", count = inbox::unread()).to_string()
        }))
        .child(segment("status-network", || {
            locale::app_locale();
            let key = if network().online() {
                "shell.status.online"
            } else {
                "shell.status.offline"
            };
            t!(key).to_string()
        }))
        // The error takes the free room; it is the one part read out as it
        // changes.
        .child(
            view().flex_1().test_id("status-error").child(
                text(error_line)
                    .text_xs()
                    .number_of_lines(1)
                    .text_color(move || theme().destructive)
                    .accessibility_live_region(|| LiveRegion::Polite),
            ),
        )
        .child(when(wide, || {
            view()
                .flex_row()
                .gap_3()
                .child(when(
                    || degraded_note().is_some(),
                    || segment("status-degraded", || degraded_note().unwrap_or_default()),
                ))
                .child(segment("status-session", || {
                    locale::app_locale();
                    match session::user() {
                        Some(user) => {
                            t!("shell.status.signed_in", name = user.display_name.as_ref())
                                .to_string()
                        }
                        None => t!("shell.status.signed_out").to_string(),
                    }
                }))
                .child(segment("status-phase", || {
                    lifecycle::phase().get().name().to_string()
                }))
        }))
}
