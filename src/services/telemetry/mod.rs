//! The telemetry gate every analytics event, breadcrumb and monitored error
//! passes: Off drops it, Local keeps it in the in-memory sinks only, Remote
//! also batches it to an OTLP/HTTP collector through the HTTP seam.
//!
//! The gate is per engine thread: the store sets it from the config
//! (`store::telemetry`), and a thread with no engine stays Off.

pub mod otlp;

use std::cell::RefCell;
use std::time::Duration;

use nsh_core::prelude::*;
use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::error::AppError;
use crate::services::{http, manifest, time};

pub use otlp::Record;

/// What the user consented to. Off until they choose.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TelemetryMode {
    /// Nothing is recorded.
    #[default]
    Off,
    /// Recorded in memory on this device, sent nowhere.
    Local,
    /// Recorded, and sent to the configured collector.
    Remote,
}

impl TelemetryMode {
    /// Every mode, in the order the settings show them.
    pub const ALL: [TelemetryMode; 3] = [Self::Off, Self::Local, Self::Remote];

    /// The stored and shown name: `"off"`, `"local"`, `"remote"`.
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Off => "off",
            Self::Local => "local",
            Self::Remote => "remote",
        }
    }
}

/// A batch this full is sent at once rather than after [`FLUSH_AFTER`].
pub const BATCH_MAX: usize = 20;
/// How long a record waits for others before its batch is sent.
pub const FLUSH_AFTER: Duration = Duration::from_secs(5);
/// The most records the queue keeps while the collector is unreachable.
const QUEUE_MAX: usize = 500;

#[derive(Default)]
struct Gate {
    mode: TelemetryMode,
    endpoint: String,
    queue: Vec<Record>,
    sent: u64,
    last_error: Option<String>,
    in_flight: bool,
}

thread_local! {
    static GATE: RefCell<Gate> = RefCell::new(Gate::default());
}

/// What the gate holds now, for Diagnostics.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct TelemetryStatus {
    pub mode: TelemetryMode,
    pub endpoint: String,
    /// Records waiting to be sent (Remote only).
    pub queued: usize,
    /// Records the collector accepted since launch.
    pub sent: u64,
    /// Why the last send failed, until one succeeds.
    pub last_error: Option<String>,
}

/// Sets this engine's mode and collector. Leaving Remote drops the queue:
/// nothing recorded under consent to send is sent after it was withdrawn.
pub fn configure(mode: TelemetryMode, endpoint: &str) {
    GATE.with(|gate| {
        let mut gate = gate.borrow_mut();
        gate.mode = mode;
        gate.endpoint = endpoint.to_owned();
        if mode != TelemetryMode::Remote {
            gate.queue.clear();
            gate.last_error = None;
        }
    });
}

/// This engine's mode.
pub fn mode() -> TelemetryMode {
    GATE.with(|gate| gate.borrow().mode)
}

/// The gate's counters.
pub fn status() -> TelemetryStatus {
    GATE.with(|gate| {
        let gate = gate.borrow();
        TelemetryStatus {
            mode: gate.mode,
            endpoint: gate.endpoint.clone(),
            queued: gate.queue.len(),
            sent: gate.sent,
            last_error: gate.last_error.clone(),
        }
    })
}

/// Passes one record through the gate: whether the caller may keep it
/// locally (false when Off). Under Remote it is also queued for export.
pub fn admit(severity: &'static str, body: &str, attributes: Value) -> bool {
    let (mode, flush_now, schedule) = GATE.with(|gate| {
        let mut gate = gate.borrow_mut();
        if gate.mode != TelemetryMode::Remote {
            return (gate.mode, false, false);
        }
        gate.queue.push(Record {
            severity,
            body: body.to_owned(),
            attributes,
            at_ms: time::now_ms(),
        });
        let over = gate.queue.len().saturating_sub(QUEUE_MAX);
        gate.queue.drain(0..over);
        (gate.mode, gate.queue.len() >= BATCH_MAX, !gate.in_flight)
    });
    if flush_now || schedule {
        schedule_flush(if flush_now { None } else { Some(FLUSH_AFTER) });
    }
    mode != TelemetryMode::Off
}

/// Starts a flush after `delay` (now for `None`), detached from whichever
/// screen recorded the event, so leaving it does not cancel the send.
fn schedule_flush(delay: Option<Duration>) {
    GATE.with(|gate| gate.borrow_mut().in_flight = true);
    Owner::detached().run(|| {
        spawn(async move {
            if let Some(delay) = delay {
                timer(delay).await;
            }
            let _ = flush().await;
            GATE.with(|gate| gate.borrow_mut().in_flight = false);
        })
    });
}

/// Sends every queued record in one batch: how many the collector took.
/// A failed send keeps the batch queued for the next flush.
pub async fn flush() -> Result<usize, AppError> {
    let (batch, endpoint) = GATE.with(|gate| {
        let mut gate = gate.borrow_mut();
        (std::mem::take(&mut gate.queue), gate.endpoint.clone())
    });
    if batch.is_empty() {
        return Ok(0);
    }
    let failed = |reason: String| {
        GATE.with(|gate| {
            let mut gate = gate.borrow_mut();
            let newer = std::mem::take(&mut gate.queue);
            gate.queue = batch.clone();
            gate.queue.extend(newer);
            gate.last_error = Some(reason.clone());
        });
        AppError::new("telemetry", "Telemetry could not be sent").detail(reason)
    };
    if endpoint.is_empty() {
        return Err(failed("no collector endpoint is configured".into()));
    }
    let (name, _, version) = manifest::info();
    let request = nsh_core::element::HttpRequest::post(
        otlp::logs_url(&endpoint),
        otlp::encode(&batch, &name, &version).into_bytes(),
    )
    .header("Content-Type", "application/json");
    match http::client().send(request).await {
        Ok(response) if response.ok() => {
            GATE.with(|gate| {
                let mut gate = gate.borrow_mut();
                gate.sent += batch.len() as u64;
                gate.last_error = None;
            });
            Ok(batch.len())
        }
        Ok(response) => Err(failed(format!("status {}", response.status()))),
        Err(error) => Err(failed(error.to_string())),
    }
}
