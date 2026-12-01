//! The Updates card: the version that runs, and the update's every phase
//! from `store::update` with the one action that phase allows.

use nsh_core::prelude::*;
// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use crate::store::locale;
use crate::store::update::{self, UpdatePhase};
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    controls, layout, text,
};

/// Which body a phase shows: the body is made again only when this changes.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
enum Shown {
    NotConfigured,
    Unsupported,
    Idle,
    Checking,
    UpToDate,
    Available,
    Downloading,
    Ready,
    Installing,
    Failed,
}

fn shown(phase: &UpdatePhase) -> Shown {
    match phase {
        UpdatePhase::NotConfigured => Shown::NotConfigured,
        UpdatePhase::Unsupported(_) => Shown::Unsupported,
        UpdatePhase::Idle => Shown::Idle,
        UpdatePhase::Checking => Shown::Checking,
        UpdatePhase::UpToDate => Shown::UpToDate,
        UpdatePhase::Available(_) => Shown::Available,
        UpdatePhase::Downloading { .. } => Shown::Downloading,
        UpdatePhase::Ready(_) => Shown::Ready,
        UpdatePhase::Installing => Shown::Installing,
        UpdatePhase::Failed { .. } => Shown::Failed,
    }
}

/// `bytes` in megabytes, as the download's progress says it.
fn megabytes(bytes: u64) -> String {
    format!("{:.1} MB", bytes as f64 / 1_000_000.0)
}

/// What the status line says now, translated.
fn status() -> String {
    locale::app_locale();
    match update::phase() {
        UpdatePhase::NotConfigured => t!("settings.updates.not_configured").into(),
        UpdatePhase::Unsupported(why) => why.to_owned(),
        UpdatePhase::Idle => t!("settings.updates.idle").into(),
        UpdatePhase::Checking => t!("settings.updates.checking").into(),
        UpdatePhase::UpToDate => t!("settings.updates.up_to_date").into(),
        UpdatePhase::Available(release) => {
            t!("settings.updates.available", version = release.version).into()
        }
        UpdatePhase::Downloading {
            version,
            received,
            total,
        } => {
            let amount = match total {
                Some(total) => format!("{} / {}", megabytes(received), megabytes(total)),
                None => megabytes(received),
            };
            t!(
                "settings.updates.downloading",
                version = version,
                amount = amount
            )
            .into()
        }
        UpdatePhase::Ready(version) => t!("settings.updates.ready", version = version).into(),
        UpdatePhase::Installing => t!("settings.updates.installing").into(),
        UpdatePhase::Failed { message, .. } => {
            t!("settings.updates.failed", message = message).into()
        }
    }
}

/// The download's share, 0 to 100.
fn downloaded() -> f32 {
    match update::phase() {
        UpdatePhase::Downloading {
            received,
            total: Some(total),
            ..
        } if total > 0 => (received as f64 * 100.0 / total as f64) as f32,
        _ => 0.0,
    }
}

fn action(key: &'static str, id: &'static str, on_press: fn()) -> View {
    view()
        .flex_row()
        .child(view().test_id(id).child(button_with(
            locale::text(key),
            ButtonVariant::Primary,
            ButtonSize::Medium,
            false,
            None,
            on_press,
        )))
}

/// The body under the status line for `shown`.
fn body(shown: Shown) -> AnyElement {
    match shown {
        Shown::NotConfigured => text::muted(locale::text("settings.updates.how")).into_element(),
        Shown::Unsupported | Shown::Installing => view().into_element(),
        Shown::Idle | Shown::UpToDate => action(
            "settings.updates.check",
            "settings-updates-check",
            update::check,
        )
        .into_element(),
        Shown::Checking => controls::progress_indeterminate().into_element(),
        Shown::Available => view()
            .gap_2()
            .child(
                view()
                    .test_id("settings-updates-notes")
                    .child(text::body(move || match update::phase() {
                        UpdatePhase::Available(release) => release.notes.unwrap_or_default(),
                        _ => String::new(),
                    })),
            )
            .child(action(
                "settings.updates.download",
                "settings-updates-download",
                update::download,
            ))
            .into_element(),
        Shown::Downloading => view()
            .test_id("settings-updates-progress")
            .child(controls::progress(downloaded))
            .into_element(),
        Shown::Ready => action(
            "settings.updates.restart",
            "settings-updates-restart",
            update::install,
        )
        .into_element(),
        Shown::Failed => action(
            "settings.updates.retry",
            "settings-updates-retry",
            update::retry,
        )
        .into_element(),
    }
}

/// The Updates card.
pub fn updates_card() -> impl IntoElement {
    let now = computed(|| shown(&update::phase()));
    let version = update::current_version();
    layout::card()
        .test_id("settings-updates")
        .child(text::section_title(locale::text("settings.updates.title")))
        .child(text::muted(move || {
            locale::app_locale();
            t!("settings.updates.version", version = version).to_string()
        }))
        .child(
            view()
                .test_id("settings-updates-status")
                .child(text::body(status)),
        )
        .child(dynamic(move || {
            let shown = now.get();
            untracked(|| body(shown))
        }))
}
