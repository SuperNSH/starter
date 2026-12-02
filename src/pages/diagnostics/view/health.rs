//! The page's top actions, where the app keeps its files, connectivity, and
//! the platform's answers (notifications, the secret store, undo).

use nsh_core::element::SharedString;
use nsh_core::prelude::*;
// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use super::{action, actions, card, row, section, tr};
use crate::services::{logging, manifest, secrets, telemetry};
use crate::store::connectivity::{self, Probe};
use crate::store::hotkey::{self, HotkeyStatus};
use crate::store::{config, crash, errors, locale, undo};

/// Copy all, the logs folder, first run, a test panic, the latest error.
pub(super) fn actions_card() -> impl IntoElement {
    // The note's translation key, so it redraws in a new language.
    let note = signal(None::<&'static str>);
    let mut buttons = vec![
        action(
            "Copy all diagnostics",
            "diagnostics.actions.copy_all",
            move || {
                drop(set_clipboard(summary()));
                note.set(Some("diagnostics.actions.copied"));
            },
        ),
        action(
            "Reset first-run",
            "diagnostics.actions.reset_first_run",
            move || {
                config::reset_first_run();
                note.set(Some("diagnostics.actions.first_run_reset"));
            },
        ),
        action(
            "Trigger test panic",
            "diagnostics.actions.panic",
            move || {
                crash::trigger_test_panic();
                note.set(Some("diagnostics.actions.panicked"));
            },
        ),
        action(
            "Dismiss latest error",
            "diagnostics.actions.dismiss_error",
            || {
                let newest = errors::errors().with_untracked(|q| q.0.last().map(|e| e.id));
                if let Some(id) = newest {
                    errors::dismiss_error(id);
                }
            },
        ),
    ];
    if is_desktop() {
        buttons.push(action(
            "Open logs folder",
            "diagnostics.actions.open_logs",
            || {
                if let Some(dir) = logging::default_dir() {
                    drop(open_path(dir));
                }
            },
        ));
    }
    card([
        section("diagnostics.actions.title").into_element(),
        actions(buttons).into_element(),
        text(move || note.get().map(tr).unwrap_or_default())
            .text_sm()
            .text_color(move || nsh_base::theme().muted_foreground)
            .into_element(),
    ])
}

/// A path as the bug report quotes it, or why there is none.
fn shown(path: Option<std::path::PathBuf>) -> SharedString {
    path.map_or_else(
        || "None on this platform".into(),
        |path| path.display().to_string().into(),
    )
}

/// A path as a row shows it, or why there is none, translated.
fn shown_path(path: &Option<String>) -> SharedString {
    match path {
        Some(path) => path.clone().into(),
        None => tr("diagnostics.folders.none").into(),
    }
}

/// Where the app keeps its data, config, crash reports and log.
pub(super) fn paths_card() -> impl IntoElement {
    let text_of = |path: Option<std::path::PathBuf>| path.map(|p| p.display().to_string());
    let data = text_of(data_dir());
    let config = text_of(data_dir().map(|dir| dir.join("storage.json")));
    let crashes = text_of(crash::dir());
    let logs = text_of(logging::default_dir());
    card([
        section("diagnostics.folders.title").into_element(),
        row("diagnostics.folders.data", move || shown_path(&data)).into_element(),
        row("diagnostics.folders.config", move || {
            format!(
                "{} ({} {})",
                shown_path(&config),
                tr("diagnostics.folders.key"),
                config::CONFIG_KEY
            )
            .into()
        })
        .into_element(),
        row("diagnostics.folders.crashes", move || shown_path(&crashes)).into_element(),
        row("diagnostics.folders.logs", move || shown_path(&logs)).into_element(),
        // NSH 0.7.1 names no cache folder to the app.
        row("diagnostics.folders.cache", || {
            tr("diagnostics.folders.cache_engine").into()
        })
        .into_element(),
    ])
}

/// The probe's state in words, translated, as the card shows it.
fn probe_label(probe: &Probe) -> String {
    locale::app_locale();
    match probe {
        Probe::NotChecked => t!("diagnostics.probe.not_checked").to_string(),
        Probe::Off => t!("diagnostics.probe.off").to_string(),
        Probe::Checking => t!("diagnostics.probe.checking").to_string(),
        Probe::Reachable(ms) => {
            t!("diagnostics.probe.reachable", ms = format!("{ms:.0}")).to_string()
        }
        Probe::Unreachable(why) => t!("diagnostics.probe.unreachable", why = why).to_string(),
    }
}

/// The probe's state in words, in English, as the bug report quotes it.
fn probe_text(probe: &Probe) -> String {
    match probe {
        Probe::NotChecked => "Not checked".into(),
        Probe::Off => "Off (no probe URL in the config)".into(),
        Probe::Checking => "Checking…".into(),
        Probe::Reachable(ms) => format!("Reachable in {ms:.0} ms"),
        Probe::Unreachable(why) => format!("Unreachable: {why}"),
    }
}

/// The platform's network report, the probe, and the check.
pub(super) fn connectivity_card() -> impl IntoElement {
    card([
        section("diagnostics.connectivity.title").into_element(),
        row("diagnostics.connectivity.status", || {
            tr(if connectivity::online() {
                "diagnostics.connectivity.online"
            } else {
                "diagnostics.connectivity.offline"
            })
            .into()
        })
        .into_element(),
        row("diagnostics.connectivity.network", || {
            let status = connectivity::status();
            let mut line = status.network;
            if status.expensive {
                line.push_str(&tr("diagnostics.connectivity.expensive"));
            }
            if status.constrained {
                line.push_str(&tr("diagnostics.connectivity.constrained"));
            }
            line.into()
        })
        .into_element(),
        row("diagnostics.connectivity.probe", || {
            probe_label(&connectivity::status().probe).into()
        })
        .into_element(),
        actions([action(
            "Check connectivity",
            "diagnostics.connectivity.check",
            connectivity::check,
        )])
        .into_element(),
    ])
}

/// Notification permission, the secret store, and the undo history.
pub(super) fn platform_card() -> impl IntoElement {
    // The platform's answer as it names it; none yet while asking.
    let permission = signal(None::<SharedString>);
    spawn(async move {
        let answer = notification_permission().await;
        permission.set(Some(format!("{answer:?}").into()));
    });
    let secure = signal(Secure::NotChecked);
    let check_secure = move || {
        secure.set(Secure::Checking);
        spawn(async move {
            secure.set(match secrets::read("diagnostics.check").await {
                Ok(_) => Secure::Available,
                Err(error) => Secure::Unavailable(error.to_string()),
            });
        });
    };
    card([
        section("diagnostics.platform.title").into_element(),
        row("diagnostics.platform.notifications", move || {
            permission
                .get()
                .unwrap_or_else(|| tr("diagnostics.platform.asking").into())
        })
        .into_element(),
        row("diagnostics.platform.secure_storage", move || {
            locale::app_locale();
            match secure.get() {
                Secure::NotChecked => t!("diagnostics.probe.not_checked").to_string().into(),
                Secure::Checking => t!("diagnostics.probe.checking").to_string().into(),
                Secure::Available => t!("diagnostics.platform.available").to_string().into(),
                Secure::Unavailable(error) => t!("diagnostics.platform.unavailable", error = error)
                    .to_string()
                    .into(),
            }
        })
        .into_element(),
        row("diagnostics.platform.shortcut", || {
            locale::app_locale();
            let (key, status) = hotkey::status();
            match status {
                HotkeyStatus::Registered => t!("diagnostics.platform.registered", key = key)
                    .to_string()
                    .into(),
                HotkeyStatus::Refused => t!("diagnostics.platform.refused", key = key)
                    .to_string()
                    .into(),
                HotkeyStatus::NotRegistered => {
                    t!("diagnostics.platform.not_registered").to_string().into()
                }
            }
        })
        .into_element(),
        row("diagnostics.platform.undo", || {
            locale::app_locale();
            let (back, forward) = undo::history().with(undo::UndoHistory::depth);
            t!(
                "diagnostics.platform.undo_depth",
                back = back,
                forward = forward
            )
            .to_string()
            .into()
        })
        .into_element(),
        row("diagnostics.platform.undo_labels", || {
            let labels = undo::history().with(undo::UndoHistory::labels);
            if labels.is_empty() {
                tr("diagnostics.platform.nothing_to_undo").into()
            } else {
                labels
                    .into_iter()
                    .take(3)
                    .collect::<Vec<_>>()
                    .join(", ")
                    .into()
            }
        })
        .into_element(),
        actions([action(
            "Check secure storage",
            "diagnostics.platform.check_secure",
            check_secure,
        )])
        .into_element(),
    ])
}

/// The secure store's check, as the card shows it.
#[derive(Clone, PartialEq)]
enum Secure {
    NotChecked,
    Checking,
    Available,
    Unavailable(String),
}

/// Everything a bug report wants, as plain text ("Copy all diagnostics").
pub(super) fn summary() -> String {
    let (name, id, version) = manifest::info();
    let app_config = config::load();
    let lints = config::validation::validate(&app_config);
    let status = telemetry::status();
    let crashes = crash::crashes().get_untracked();
    let net = untracked(connectivity::status);
    let (back, forward) = undo::history().with_untracked(undo::UndoHistory::depth);
    let mut out = format!(
        "{name} {version} ({id})\nos: {} {}\ndata: {}\nconfig: v{} theme={} palette={}\n",
        std::env::consts::OS,
        std::env::consts::ARCH,
        shown(data_dir()),
        app_config.schema_version,
        app_config.theme,
        app_config.palette,
    );
    for lint in lints {
        out.push_str(&format!(
            "lint {}: {}\n",
            lint.severity.as_str(),
            lint.message
        ));
    }
    if let Some(reason) = config::quarantined() {
        out.push_str(&format!("config quarantined: {reason}\n"));
    }
    out.push_str(&format!(
        "crash reports: {}\ntelemetry: {} queued={} sent={}\nnetwork: {} online={} probe={}\nundo: {back}/{forward}\nerrors queued: {}\n",
        crashes.reports.len(),
        status.mode.as_str(),
        status.queued,
        status.sent,
        net.network,
        net.online,
        probe_text(&net.probe),
        errors::errors().with_untracked(|q| q.0.len()),
    ));
    for line in logging::log_tail(20) {
        out.push_str(&format!("[{}] {}\n", line.level.as_str(), line.message));
    }
    out
}
