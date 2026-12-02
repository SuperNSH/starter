//! The crash reports waiting on this device (`services::crash_report`
//! writes them from its panic hook), and their upload: to the config's
//! `crash_report_endpoint`, retried with backoff; with no endpoint they
//! stay local.

use std::path::PathBuf;
use std::time::Duration;

use nsh_core::prelude::*;

use super::{config, tasks};
use crate::services::crash_report::{self, CrashReport};
use crate::services::time;

/// The waits between upload attempts; after the last, the upload stops
/// until it is asked for again.
pub const RETRY_DELAYS: [Duration; 3] = [
    Duration::from_secs(1),
    Duration::from_secs(2),
    Duration::from_secs(4),
];

/// Where the upload stands.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Upload {
    pub in_progress: bool,
    /// The attempt running or last run, from 1.
    pub attempt: u32,
    /// Reports the endpoint accepted since launch.
    pub uploaded: u32,
    pub last_error: Option<String>,
    /// When the next attempt starts, on the engine's clock.
    pub next_retry_ms: Option<f64>,
}

/// The reports on disk, newest first, and the upload's state.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Crashes {
    pub reports: Vec<CrashReport>,
    pub upload: Upload,
}

/// The state. Tracked; [`refresh`] reads the disk.
pub fn crashes() -> Signal<Crashes> {
    global::<Crashes>()
}

/// Where reports are written, when the host keeps files for the app.
pub fn dir() -> Option<PathBuf> {
    data_dir().map(|dir| crash_report::reports_dir(&dir))
}

/// Re-reads the reports on disk.
pub fn refresh() {
    let reports = data_dir()
        .map(|dir| crash_report::pending(&dir))
        .unwrap_or_default();
    crashes().update(|state| state.reports = reports);
}

/// Deletes report `id`.
pub fn delete(id: &str) {
    if let Some(dir) = data_dir()
        && let Err(error) = crash_report::delete(&dir, id)
    {
        crate::services::logging::log_warn(&format!("crash report {id}: {error}"));
    }
    refresh();
}

/// Puts report `id` on the clipboard as JSON.
pub fn copy(id: &str) {
    let report = crashes()
        .with_untracked(|state| state.reports.iter().find(|report| report.id == id).cloned());
    if let Some(json) = report.and_then(|r| serde_json::to_string_pretty(&r).ok()) {
        drop(set_clipboard(json));
    }
}

/// Panics on a background thread (the hook writes a report), then lists it.
pub fn trigger_test_panic() {
    crash_report::trigger_test_panic();
    refresh();
}

fn set_upload(change: impl FnOnce(&mut Upload)) {
    crashes().update(|state| change(&mut state.upload));
}

/// Uploads every waiting report, retrying after [`RETRY_DELAYS`]. Without
/// an endpoint nothing leaves the device and the state says so.
/// At launch: sends what earlier runs left, when an endpoint is set. Reads
/// the config without saving it, so a migration's save waits for a real load.
pub fn upload_at_launch() {
    let endpoint = config::peek().crash_report_endpoint;
    let waiting = data_dir().is_some_and(|dir| !crash_report::pending(&dir).is_empty());
    if !endpoint.is_empty() && waiting {
        upload();
    }
}

pub fn upload() {
    let endpoint = config::load().crash_report_endpoint;
    if endpoint.is_empty() {
        set_upload(|u| u.last_error = Some("No endpoint set: reports stay on this device".into()));
        return;
    }
    let Some(data) = data_dir() else {
        return;
    };
    if crashes().with_untracked(|state| state.upload.in_progress) {
        return;
    }
    set_upload(|u| {
        u.in_progress = true;
        u.last_error = None;
    });
    tasks::spawn_task("crash-upload", async move {
        for attempt in 0..=RETRY_DELAYS.len() {
            set_upload(|u| {
                u.attempt = attempt as u32 + 1;
                u.next_retry_ms = None;
            });
            let mut failed = None;
            for report in crash_report::pending(&data) {
                match crash_report::upload(&endpoint, &report).await {
                    Ok(()) => {
                        let _ = crash_report::delete(&data, &report.id);
                        set_upload(|u| u.uploaded += 1);
                    }
                    Err(error) => {
                        failed = Some(error.to_string());
                        break;
                    }
                }
            }
            refresh();
            let Some(reason) = failed else {
                set_upload(|u| u.last_error = None);
                break;
            };
            let delay = RETRY_DELAYS.get(attempt).copied();
            set_upload(|u| {
                u.last_error = Some(reason);
                u.next_retry_ms = delay.map(|d| time::now_ms() + d.as_secs_f64() * 1000.0);
            });
            match delay {
                Some(delay) => timer(delay).await,
                None => break,
            }
        }
        set_upload(|u| {
            u.in_progress = false;
            u.next_retry_ms = None;
        });
    });
}
