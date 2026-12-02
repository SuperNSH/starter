//! The user's telemetry consent (off, local, remote) as a signal, saved in
//! the config, and the actions Settings and Diagnostics run on the gate
//! (`services::telemetry`).

use nsh_core::prelude::*;
use serde_json::json;

use super::{config, errors, tasks};
use crate::services::analytics::{self, AnalyticsEvent};
use crate::services::telemetry::{self, TelemetryMode, TelemetryStatus};

/// The chosen mode, read from the config the first time it is asked for.
#[derive(Clone, PartialEq)]
struct Mode(TelemetryMode);

impl Default for Mode {
    fn default() -> Self {
        Self(config::peek().telemetry_mode)
    }
}

/// Bumped by every action here, so Diagnostics re-reads the gate's counters.
#[derive(Clone, Default, PartialEq)]
struct Revision(u64);

fn bump() {
    global::<Revision>().update(|r| r.0 += 1);
}

/// The mode the user chose. Tracked.
pub fn mode() -> TelemetryMode {
    global::<Mode>().get().0
}

/// Switches the mode and saves it; the gate follows the save.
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

/// The gate's counters (queued, sent, last error). Tracked through the
/// actions here; other events show at the next action or refresh.
pub fn status() -> TelemetryStatus {
    global::<Revision>().with(|_| ());
    telemetry::status()
}

/// The newest `count` events the local sink kept, newest first. Tracked
/// like [`status`].
pub fn recent(count: usize) -> Vec<AnalyticsEvent> {
    global::<Revision>().with(|_| ());
    let mut events = analytics::sink().events();
    events.reverse();
    events.truncate(count);
    events
}

/// Re-reads the counters.
pub fn refresh() {
    bump();
}

/// Tracks one `test_event`, through the gate like any other.
pub fn send_test_event() {
    analytics::track("test_event", json!({ "source": "diagnostics" }));
    bump();
}

/// Sends the queue now instead of after the batch delay.
pub fn flush() {
    tasks::spawn_task("telemetry-flush", async {
        if let Err(error) = telemetry::flush().await {
            crate::services::logging::log_warn(&error.to_string());
        }
        bump();
    });
}
