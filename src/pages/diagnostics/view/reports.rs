//! What the app reports about itself: crash reports waiting on the device,
//! and the telemetry gate's mode, queue and local ring.

use nsh_base::theme;
use nsh_core::element::SharedString;
use nsh_core::prelude::*;
// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use super::{action, actions, card, row, section, tr};
use crate::services::crash_report::CrashReport;
use crate::services::time;
use crate::store::{config, crash, locale, telemetry};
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
        section("diagnostics.crash.title").into_element(),
        row("diagnostics.crash.pending", move || {
            if wasm {
                return tr("diagnostics.crash.not_on_web").into();
            }
            locale::app_locale();
            state
                .with(|s| match s.reports.len() {
                    0 => tr("diagnostics.none"),
                    n => t!("diagnostics.crash.waiting", n = n).to_string(),
                })
                .into()
        })
        .into_element(),
        row("diagnostics.crash.upload_to", move || {
            if endpoint.is_empty() {
                tr("diagnostics.crash.no_endpoint").into()
            } else {
                endpoint.clone().into()
            }
        })
        .into_element(),
        row("diagnostics.crash.upload", move || {
            upload_text(&state.get().upload).into()
        })
        .into_element(),
        each(
            move || state.get().reports,
            |report: &CrashReport| report.id.clone(),
            |report, _| report_row(report.get_untracked()),
        )
        .into_element(),
        actions([
            action(
                "Upload reports",
                "diagnostics.crash.upload_all",
                crash::upload,
            ),
            action(
                "Refresh reports",
                "diagnostics.crash.refresh",
                crash::refresh,
            ),
        ])
        .into_element(),
    ])
}

/// The upload's state in words, translated.
fn upload_text(upload: &crash::Upload) -> String {
    locale::app_locale();
    let mut line = if upload.in_progress {
        t!("diagnostics.crash.attempt", n = upload.attempt).to_string()
    } else if upload.uploaded > 0 {
        t!("diagnostics.crash.uploaded", n = upload.uploaded).to_string()
    } else {
        tr("diagnostics.crash.idle")
    };
    if let Some(error) = &upload.last_error {
        line.push_str(&format!("; {error}"));
    }
    if let Some(at) = upload.next_retry_ms {
        let at = time::format_time(at);
        line.push_str(&t!("diagnostics.crash.retry_at", time = at));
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
            small("Copy", "diagnostics.crash.copy", move || {
                crash::copy(&copy_id)
            }),
            small("Delete", "diagnostics.crash.delete", move || {
                crash::delete(&id)
            }),
        ]))
}

/// A report's ghost button: `name` is its accessible name, English in
/// every language; the label is the translation under `key`.
fn small(
    name: &'static str,
    key: &'static str,
    on_press: impl Fn() + 'static,
) -> crate::ui::button::ButtonElement {
    button_with(
        locale::text(key),
        ButtonVariant::Ghost,
        ButtonSize::Small,
        false,
        Some(name),
        on_press,
    )
}

/// The mode, the export queue, and the events kept on the device.
pub(super) fn telemetry_card() -> impl IntoElement {
    card([
        section("diagnostics.telemetry.title").into_element(),
        row("diagnostics.telemetry.mode", || {
            use crate::services::telemetry::TelemetryMode;
            tr(match telemetry::mode() {
                TelemetryMode::Off => "diagnostics.telemetry.off",
                TelemetryMode::Local => "diagnostics.telemetry.local",
                TelemetryMode::Remote => "diagnostics.telemetry.remote",
            })
            .into()
        })
        .into_element(),
        row("diagnostics.telemetry.collector", || {
            let endpoint = telemetry::status().endpoint;
            if endpoint.is_empty() {
                tr("diagnostics.telemetry.none_set").into()
            } else {
                endpoint.into()
            }
        })
        .into_element(),
        row("diagnostics.telemetry.queue", || {
            let status = telemetry::status();
            locale::app_locale();
            let mut line = t!(
                "diagnostics.telemetry.queued",
                queued = status.queued,
                sent = status.sent
            )
            .to_string();
            if let Some(error) = status.last_error {
                line.push_str(&format!("; {error}"));
            }
            line.into()
        })
        .into_element(),
        row("diagnostics.telemetry.recent", || {
            let names: Vec<String> = telemetry::recent(RECENT_EVENTS)
                .into_iter()
                .map(|event| event.name)
                .collect();
            if names.is_empty() {
                tr("diagnostics.telemetry.nothing_kept").into()
            } else {
                names.join(", ").into()
            }
        })
        .into_element(),
        actions([
            action(
                "Send test event",
                "diagnostics.telemetry.send_test",
                telemetry::send_test_event,
            ),
            action(
                "Flush telemetry",
                "diagnostics.telemetry.flush",
                telemetry::flush,
            ),
            action(
                "Refresh telemetry",
                "diagnostics.telemetry.refresh",
                telemetry::refresh,
            ),
        ])
        .into_element(),
    ])
}
