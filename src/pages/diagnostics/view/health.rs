//! The page's top actions, where the app keeps its files, connectivity, and
//! the platform's answers (notifications, the secret store, undo).

use nsh_core::element::SharedString;
use nsh_core::prelude::*;

use super::{action, actions, card, row, section};
use crate::services::{logging, manifest, secrets, telemetry};
use crate::store::connectivity::{self, Probe};
use crate::store::hotkey::{self, HotkeyStatus};
use crate::store::{config, crash, errors, undo};

/// Copy all, the logs folder, first run, a test panic, the latest error.
pub(super) fn actions_card() -> impl IntoElement {
    let note = signal(SharedString::default());
    let mut buttons = vec![
        action("Copy all diagnostics", move || {
            drop(set_clipboard(summary()));
            note.set("Copied".into());
        }),
        action("Reset first-run", move || {
            config::reset_first_run();
            note.set("The welcome shows at the next launch".into());
        }),
        action("Trigger test panic", move || {
            crash::trigger_test_panic();
            note.set("A background thread panicked; see Crash reports".into());
        }),
        action("Dismiss latest error", || {
            let newest = errors::errors().with_untracked(|q| q.0.last().map(|e| e.id));
            if let Some(id) = newest {
                errors::dismiss_error(id);
            }
        }),
    ];
    if is_desktop() {
        buttons.push(action("Open logs folder", || {
            if let Some(dir) = logging::default_dir() {
                drop(open_path(dir));
            }
        }));
    }
    card([
        section("Actions").into_element(),
        actions(buttons).into_element(),
        text(move || note.get())
            .text_sm()
            .text_color(move || nsh_base::theme().muted_foreground)
            .into_element(),
    ])
}

/// A path as a row shows it, or why there is none.
fn shown(path: Option<std::path::PathBuf>) -> SharedString {
    path.map_or_else(
        || "None on this platform".into(),
        |path| path.display().to_string().into(),
    )
}

/// Where the app keeps its data, config, crash reports and log.
pub(super) fn paths_card() -> impl IntoElement {
    let data = shown(data_dir());
    let config = shown(data_dir().map(|dir| dir.join("storage.json")));
    let crashes = shown(crash::dir());
    let logs = shown(logging::default_dir());
    card([
        section("Folders").into_element(),
        row("Data", move || data.clone()).into_element(),
        row("Config", move || {
            format!("{config} (key {})", config::CONFIG_KEY).into()
        })
        .into_element(),
        row("Crash reports", move || crashes.clone()).into_element(),
        row("Logs", move || logs.clone()).into_element(),
        // NSH 0.7.1 names no cache folder to the app.
        row("Cache", || "Kept by the engine (no app path)".into()).into_element(),
    ])
}

/// The probe's state in words.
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
        section("Connectivity").into_element(),
        row("Status", || {
            if connectivity::online() {
                "Online".into()
            } else {
                "Offline".into()
            }
        })
        .into_element(),
        row("Network", || {
            let status = connectivity::status();
            let mut line = status.network;
            if status.expensive {
                line.push_str(", expensive");
            }
            if status.constrained {
                line.push_str(", constrained");
            }
            line.into()
        })
        .into_element(),
        row("Probe", || probe_text(&connectivity::status().probe).into()).into_element(),
        actions([action("Check connectivity", connectivity::check)]).into_element(),
    ])
}

/// Notification permission, the secret store, and the undo history.
pub(super) fn platform_card() -> impl IntoElement {
    let permission = signal(SharedString::from("Asking…"));
    spawn(async move {
        let answer = notification_permission().await;
        permission.set(format!("{answer:?}").into());
    });
    let secure = signal(SharedString::from("Not checked"));
    let check_secure = move || {
        secure.set("Checking…".into());
        spawn(async move {
            secure.set(match secrets::read("diagnostics.check").await {
                Ok(_) => "Available".into(),
                Err(error) => format!("Unavailable: {error}").into(),
            });
        });
    };
    card([
        section("Platform").into_element(),
        row("Notifications", move || permission.get()).into_element(),
        row("Secure storage", move || secure.get()).into_element(),
        row("Global shortcut", || {
            let (key, status) = hotkey::status();
            match status {
                HotkeyStatus::Registered => format!("{key}: registered").into(),
                HotkeyStatus::Refused => format!("{key}: refused by the system").into(),
                HotkeyStatus::NotRegistered => "Not registered on this platform".into(),
            }
        })
        .into_element(),
        row("Undo", || {
            let (back, forward) = undo::history().with(undo::UndoHistory::depth);
            format!("{back} to undo, {forward} to redo").into()
        })
        .into_element(),
        row("Undo labels", || {
            let labels = undo::history().with(undo::UndoHistory::labels);
            if labels.is_empty() {
                "Nothing to undo".into()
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
        actions([action("Check secure storage", check_secure)]).into_element(),
    ])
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
