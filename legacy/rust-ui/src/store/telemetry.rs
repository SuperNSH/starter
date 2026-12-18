use nsh_core::prelude::*;
use serde_json::json;

use super::{config, errors, tasks};
use crate::services::analytics::{self, AnalyticsEvent};
use crate::services::telemetry::{self, TelemetryMode, TelemetryStatus};

#[derive(Clone, PartialEq)]
struct Mode(TelemetryMode);

impl Default for Mode {
    fn default() -> Self {
        Self(config::peek().telemetry_mode)
    }
}

#[derive(Clone, Default, PartialEq)]
struct Revision(u64);

fn bump() {
    global::<Revision>().update(|r| r.0 += 1);
}

pub fn mode() -> TelemetryMode {
    global::<Mode>().get().0
}

pub fn set_mode(mode: TelemetryMode) {
    global::<Mode>().set(Mode(mode));
    let mut app_config = config::load();
    if app_config.telemetry_mode != mode {
        app_config.telemetry_mode = mode;
        if let Err(error) = config::save(&app_config) {
            errors::report_error(error);
        }
    }
    bump();
}

pub fn status() -> TelemetryStatus {
    global::<Revision>().with(|_| ());
    telemetry::status()
}

pub fn recent(count: usize) -> Vec<AnalyticsEvent> {
    global::<Revision>().with(|_| ());
    let mut events = analytics::sink().events();
    events.reverse();
    events.truncate(count);
    events
}

pub fn refresh() {
    bump();
}

pub fn send_test_event() {
    analytics::track("test_event", json!({ "source": "diagnostics" }));
    bump();
}

pub fn flush() {
    tasks::spawn_task("telemetry-flush", async {
        if let Err(error) = telemetry::flush().await {
            crate::services::logging::log_warn(&error.to_string());
        }
        bump();
    });
}
