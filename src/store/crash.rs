use std::path::PathBuf;
use std::time::Duration;

use nsh_core::prelude::*;

use super::{config, tasks};
use crate::services::crash_report::{self, CrashReport};
use crate::services::time;

pub const RETRY_DELAYS: [Duration; 3] = [
    Duration::from_secs(1),
    Duration::from_secs(2),
    Duration::from_secs(4),
];

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Upload {
    pub in_progress: bool,
    pub attempt: u32,
    pub uploaded: u32,
    pub last_error: Option<String>,
    pub next_retry_ms: Option<f64>,
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Crashes {
    pub reports: Vec<CrashReport>,
    pub upload: Upload,
}

pub fn crashes() -> Signal<Crashes> {
    global::<Crashes>()
}

pub fn dir() -> Option<PathBuf> {
    data_dir().map(|dir| crash_report::reports_dir(&dir))
}

pub fn refresh() {
    let reports = data_dir()
        .map(|dir| crash_report::pending(&dir))
        .unwrap_or_default();
    crashes().update(|state| state.reports = reports);
}

pub fn delete(id: &str) {
    if let Some(dir) = data_dir()
        && let Err(error) = crash_report::delete(&dir, id)
    {
        crate::services::logging::log_warn(&format!("crash report {id}: {error}"));
    }
    refresh();
}

pub fn copy(id: &str) {
    let report = crashes()
        .with_untracked(|state| state.reports.iter().find(|report| report.id == id).cloned());
    if let Some(json) = report.and_then(|r| serde_json::to_string_pretty(&r).ok()) {
        drop(set_clipboard_text(json));
    }
}

pub fn trigger_test_panic() {
    crash_report::trigger_test_panic();
    refresh();
}

fn set_upload(change: impl FnOnce(&mut Upload)) {
    crashes().update(|state| change(&mut state.upload));
}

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
