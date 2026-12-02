//! What the app reports about itself: crash reports waiting on the device,
//! and the telemetry gate's mode, queue and local ring.

use nsh_base::theme;
use nsh_core::element::SharedString;
use nsh_core::prelude::*;

use super::{action, actions, card, row, section};
use crate::services::crash_report::CrashReport;
use crate::services::time;
use crate::store::{config, crash, telemetry};
use crate::ui::button::{ButtonSize, ButtonVariant, button_with};

/// How many locally kept events the telemetry card lists.
const RECENT_EVENTS: usize = 5;

/// The reports on disk (Copy, Delete each), and their upload.
pub(super) fn crash_card() -> impl IntoElement {
    crash::refresh();
    let state = crash::crashes();
    let endpoint = config::load().crash_report_endpoint;
    let wasm = cfg!(target_arch = "wasm32");
    card([
        section("Crash reports").into_element(),
        row("Pending", move || {
            if wasm {
                return "Not on the web: no panic hook, no data folder".into();
            }
            state
                .with(|s| match s.reports.len() {
                    0 => "None".to_owned(),
                    n => format!("{n} waiting"),
                })
                .into()
        })
        .into_element(),
        row("Upload to", move || {
            if endpoint.is_empty() {
                "No endpoint: reports stay on this device".into()
            } else {
                endpoint.clone().into()
            }
        })
        .into_element(),
        row("Upload", move || upload_text(&state.get().upload).into()).into_element(),
        each(
            move || state.get().reports,
            |report: &CrashReport| report.id.clone(),
            |report, _| report_row(report.get_untracked()),
        )
        .into_element(),
        actions([
            action("Upload reports", crash::upload),
            action("Refresh reports", crash::refresh),
        ])
        .into_element(),
    ])
}

/// The upload's state in words.
fn upload_text(upload: &crash::Upload) -> String {
    let mut line = if upload.in_progress {
        format!("Attempt {}", upload.attempt)
    } else if upload.uploaded > 0 {
        format!("{} uploaded", upload.uploaded)
    } else {
        "Idle".to_owned()
    };
    if let Some(error) = &upload.last_error {
        line.push_str(&format!("; {error}"));
    }
    if let Some(at) = upload.next_retry_ms {
        line.push_str(&format!("; retry at {}", time::format_time(at)));
    }
    line
}

/// One report: its message, where and when, and Copy and Delete.
fn report_row(report: CrashReport) -> impl IntoElement {
    let id = report.id.clone();
    let copy_id = id.clone();
    let title = SharedString::from(report.message.clone());
    let detail = SharedString::from(format!(
        "{} · {} · {} · v{}",
        report.timestamp, report.location, report.phase, report.app_version
    ));
    view()
        .w_full()
        .gap_1()
        .child(
            text(title)
                .text_sm()
                .number_of_lines(2)
                .text_color(move || theme().foreground),
        )
        .child(
            text(detail)
                .text_xs()
                .number_of_lines(2)
                .text_color(move || theme().muted_foreground),
        )
        .child(actions([
            small("Copy", move || crash::copy(&copy_id)),
            small("Delete", move || crash::delete(&id)),
        ]))
}

fn small(label: &'static str, on_press: impl Fn() + 'static) -> crate::ui::button::ButtonElement {
    button_with(
        label,
        ButtonVariant::Ghost,
        ButtonSize::Small,
        false,
        Some(label),
        on_press,
    )
}

/// The mode, the export queue, and the events kept on the device.
pub(super) fn telemetry_card() -> impl IntoElement {
    card([
        section("Telemetry").into_element(),
        row("Mode", || telemetry::mode().as_str().into()).into_element(),
        row("Collector", || {
            let endpoint = telemetry::status().endpoint;
            if endpoint.is_empty() {
                "None set".into()
            } else {
                endpoint.into()
            }
        })
        .into_element(),
        row("Queue", || {
            let status = telemetry::status();
            let mut line = format!("{} queued, {} sent", status.queued, status.sent);
            if let Some(error) = status.last_error {
                line.push_str(&format!("; {error}"));
            }
            line.into()
        })
        .into_element(),
        row("Recent", || {
            let names: Vec<String> = telemetry::recent(RECENT_EVENTS)
                .into_iter()
                .map(|event| event.name)
                .collect();
            if names.is_empty() {
                "Nothing kept".into()
            } else {
                names.join(", ").into()
            }
        })
        .into_element(),
        actions([
            action("Send test event", telemetry::send_test_event),
            action("Flush telemetry", telemetry::flush),
            action("Refresh telemetry", telemetry::refresh),
        ])
        .into_element(),
    ])
}
