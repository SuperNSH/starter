use nsh_base::theme;
use nsh_core::{LiveRegion, prelude::*};

use rust_i18n::t;

use crate::store::{
    errors,
    hotkey::{self, HotkeyStatus},
    inbox, lifecycle, locale, nav, session,
    tasks::{self, TaskState},
};

pub const HEIGHT: f32 = 25.0;

const WIDE: f32 = 1000.0;

pub fn running_tasks() -> usize {
    tasks::tasks().with(|log| {
        log.0
            .iter()
            .filter(|task| task.state == TaskState::Running)
            .count()
    })
}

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

fn error_line() -> String {
    locale::app_locale();
    errors::errors().with(|queue| {
        queue.0.last().map_or_else(String::new, |error| {
            t!("shell.status.error", message = error.message.as_ref()).to_string()
        })
    })
}

fn segment(id: &str, value: impl Fn() -> String + 'static) -> impl IntoElement {
    view().test_id(id).child(
        text(value)
            .text_xs()
            .number_of_lines(1)
            .text_color(move || theme().muted_foreground),
    )
}

pub fn status_bar() -> impl IntoElement {
    let in_pane = crate::ui::glass::has_window_material;
    let native = crate::native::kit::on_macos;
    let wide = move || window().width >= px(WIDE);
    view()
        .child(when(
            move || native() && !in_pane(),
            move || crate::native::kit::native_material("titlebar"),
        ))
        .flex_row()
        .items_center()
        .gap_3()
        .px_3()
        .py_1()
        .pb_safe_area_plus(px(4.0))
        .border_t_1()
        .border_color(move || theme().border)
        .bg(move || {
            if in_pane() {
                theme().background
            } else if native() {
                AdaptiveColor::TRANSPARENT
            } else {
                theme().card
            }
        })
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
