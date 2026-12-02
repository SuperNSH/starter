//! The first cards: the app, its config and what looks wrong in it, the
//! capability registry, the background task list, the event bus's recent
//! traffic and the log tail, with the actions that prove each wiring works.

use std::time::Duration;

use nsh_base::theme;
use nsh_core::element::SharedString;
use nsh_core::prelude::*;

use super::{action, card, row, section, tr};
use crate::error::AppError;
use crate::services::{capabilities, logging, manifest, time};
use crate::store::config::{self, validation};
use crate::store::event_bus::{self, BusEvent};
use crate::store::tasks::{self, TaskInfo};
use crate::store::{errors, locale};

/// How many log lines the page shows.
const TAIL_LINES: usize = 6;

/// The app card: identity a person can quote in a bug report.
pub(super) fn app_card() -> impl IntoElement {
    let (name, id, version) = manifest::info();
    card([
        section("diagnostics.app.title").into_element(),
        row("diagnostics.app.name", move || name.clone()).into_element(),
        row("diagnostics.app.id", move || id.clone()).into_element(),
        row("diagnostics.app.version", move || version.clone()).into_element(),
    ])
}

/// The config card: what the typed config holds as the page opened, what
/// looks wrong in it, and whether an unreadable document was set aside.
pub(super) fn config_card() -> impl IntoElement {
    let app_config = config::load();
    let lints = validation::validate(&app_config);
    let schema = app_config.schema_version;
    let display_name = SharedString::from(app_config.display_name);
    let theme_setting = SharedString::from(app_config.theme);
    let palette = SharedString::from(app_config.palette);
    let mut rows = vec![
        section("diagnostics.config.title").into_element(),
        row("diagnostics.config.schema", move || {
            format!("v{schema}").into()
        })
        .into_element(),
        row("diagnostics.config.display_name", move || {
            if display_name.is_empty() {
                tr("diagnostics.config.not_set").into()
            } else {
                display_name.clone()
            }
        })
        .into_element(),
        row("diagnostics.config.theme", move || theme_setting.clone()).into_element(),
        row("diagnostics.config.palette", move || palette.clone()).into_element(),
    ];
    if let Some(reason) = config::quarantined() {
        rows.push(
            row("diagnostics.config.quarantined", move || {
                format!("{} {reason}", tr("diagnostics.config.set_aside")).into()
            })
            .into_element(),
        );
    }
    if lints.is_empty() {
        rows.push(row("diagnostics.config.lints", || tr("diagnostics.none").into()).into_element());
    }
    rows.extend(lints.into_iter().map(|lint| {
        let line = format!(
            "{}: {} ({})",
            lint.severity.as_str(),
            lint.message,
            lint.field
        );
        row("diagnostics.config.lint", move || line.clone().into()).into_element()
    }));
    card(rows)
}

/// The capabilities card: what `nsh.json` declares.
pub(super) fn capabilities_card() -> impl IntoElement {
    let caps = capabilities::registry();
    card(
        std::iter::once(section("diagnostics.capabilities.title").into_element()).chain(
            caps.into_iter().map(|cap| {
                let name = cap.name.clone();
                let (enabled, degraded, supported) = (cap.enabled, cap.degraded, cap.supported);
                let state = if degraded {
                    "diagnostics.capabilities.degraded"
                } else if enabled {
                    "diagnostics.capabilities.enabled"
                } else if !supported {
                    "diagnostics.capabilities.unsupported"
                } else {
                    "diagnostics.capabilities.not_declared"
                };
                let reason = cap.reason.map(locale::text);
                view()
                    .w_full()
                    .flex_row()
                    .items_center()
                    .gap_3()
                    .child(
                        text(move || name.clone())
                            .flex_1()
                            .text_sm()
                            .text_color(move || theme().foreground),
                    )
                    .child(
                        text(move || reason.as_ref().map(|r| r()).unwrap_or_default())
                            .text_xs()
                            .text_color(move || theme().muted_foreground),
                    )
                    .child(
                        text(locale::text(state))
                            .text_xs()
                            .text_color(move || {
                                if degraded {
                                    crate::ui::tokens::warning()
                                } else if enabled {
                                    crate::ui::tokens::success()
                                } else {
                                    theme().muted_foreground
                                }
                            }),
                    )
                    .into_element()
            }),
        ),
    )
}

/// The tasks card: the live list and the actions that exercise it.
pub(super) fn tasks_card() -> impl IntoElement {
    let tasks = tasks::tasks();
    card([
        section("diagnostics.tasks.title").into_element(),
        each(
            move || tasks.get().0,
            |info: &TaskInfo| info.id,
            |info, _| {
                view()
                    .w_full()
                    .flex_row()
                    .items_center()
                    .gap_3()
                    .child(
                        text(move || info.with(|t| t.name.clone()))
                            .flex_1()
                            .text_sm()
                            .number_of_lines(1)
                            .text_color(move || theme().foreground),
                    )
                    .child(
                        text(move || {
                            format!(
                                "#{} {}",
                                info.with(|t| t.id),
                                state_text(info.with(|t| t.state))
                            )
                        })
                        .text_xs()
                        .text_color(move || theme().muted_foreground),
                    )
                    .child(when(
                        move || info.with(|t| t.state == tasks::TaskState::Running),
                        move || {
                            let id = info.with(|t| t.id);
                            action("Cancel", "diagnostics.tasks.cancel", move || {
                                tasks::cancel(id);
                            })
                        },
                    ))
                    .into_element()
            },
        )
        .into_element(),
        empty_tasks_note().into_element(),
        view()
            .flex_row()
            .gap_2()
            .child(action(
                "Start sample task",
                "diagnostics.tasks.start_sample",
                start_sample_task,
            ))
            .child(action("Cancel all", "diagnostics.tasks.cancel_all", || {
                tasks::cancel_all();
            }))
            .into_element(),
    ])
}

/// The line under an empty task list, so the section never reads as broken.
fn empty_tasks_note() -> impl IntoElement {
    let tasks = tasks::tasks();
    when(
        move || tasks.with(|tasks| tasks.0.is_empty()),
        || {
            text(locale::text("diagnostics.tasks.empty"))
                .text_sm()
                .text_color(move || theme().muted_foreground)
        },
    )
}

/// A task's state in words: the store's lower-case name, translated.
fn state_text(state: tasks::TaskState) -> String {
    tr(match state {
        tasks::TaskState::Running => "diagnostics.tasks.running",
        tasks::TaskState::Done => "diagnostics.tasks.done",
        tasks::TaskState::Cancelled => "diagnostics.tasks.cancelled",
    })
}

/// The sample task the card starts: five ticks a second apart, so a test
/// can cancel it mid-run and a person can watch it finish.
fn start_sample_task() {
    tasks::spawn_task("sample", async {
        for _ in 0..5 {
            timer(Duration::from_secs(1)).await;
            event_bus::publish(event_bus::TOPIC_TASK, "sample tick");
        }
    });
}

/// The events card: the bus's recent traffic, oldest first.
pub(super) fn events_card() -> impl IntoElement {
    let events = event_bus::events();
    card([
        section("diagnostics.events.title").into_element(),
        each(
            move || events.get().0,
            |event: &BusEvent| event.id,
            |event, _| {
                view()
                    .w_full()
                    .flex_row()
                    .items_start()
                    .gap_2()
                    .child(
                        text(move || event.with(|e| e.topic.clone()))
                            .text_sm()
                            .text_color(move || theme().foreground),
                    )
                    .child(
                        text(move || event.with(|e| e.payload.clone()))
                            .flex_1()
                            .text_sm()
                            .number_of_lines(1)
                            .text_color(move || theme().muted_foreground),
                    )
                    .child(
                        text(move || time::format_time(event.with(|e| e.at_ms)))
                            .text_xs()
                            .text_color(move || theme().muted_foreground),
                    )
                    .into_element()
            },
        )
        .into_element(),
        empty_events_note().into_element(),
        view()
            .flex_row()
            .gap_2()
            .child(action(
                "Publish test events",
                "diagnostics.events.publish",
                publish_test_events,
            ))
            .child(action(
                "Send test error",
                "diagnostics.events.send_error",
                send_test_error,
            ))
            .into_element(),
    ])
}

/// Three events in one batch, so the ordering on screen is checkable.
fn publish_test_events() {
    for word in ["first", "second", "third"] {
        event_bus::publish("diagnostic.batch", word);
    }
}

/// Raises a real error through the central surface, so the wiring from
/// this page to whatever the root mounted is provable in the field.
fn send_test_error() {
    errors::report_error(
        AppError::new("diagnostic", tr("diagnostics.events.test_error"))
            .detail(tr("diagnostics.events.test_error_detail")),
    );
}

/// The note under an empty event list.
fn empty_events_note() -> impl IntoElement {
    let events = event_bus::events();
    when(
        move || events.with(|events| events.0.is_empty()),
        || {
            text(locale::text("diagnostics.events.empty"))
                .text_sm()
                .text_color(move || theme().muted_foreground)
        },
    )
}

/// The log card: the tail, and clearing it.
pub(super) fn log_card() -> impl IntoElement {
    // The tail is a snapshot the card refreshes when it builds and when
    // its own action runs; live-tailing the file is the log's own job.
    let tail = signal(Vec::<SharedString>::new());
    let refresh = move || {
        tail.set(
            logging::log_tail(TAIL_LINES)
                .iter()
                .map(|line| {
                    SharedString::from(format!("[{}] {}", line.level.as_str(), line.message))
                })
                .collect(),
        );
    };
    refresh();
    card([
        section("diagnostics.log.title").into_element(),
        each(
            move || {
                tail.get()
                    .into_iter()
                    .enumerate()
                    .collect::<Vec<(usize, SharedString)>>()
            },
            |at: &(usize, SharedString)| at.0,
            |line, _| {
                view().child(
                    text(move || line.with(|(_, text)| text.clone()))
                        .w_full()
                        .text_xs()
                        .number_of_lines(1)
                        .text_color(move || theme().muted_foreground),
                )
            },
        )
        .into_element(),
        when(
            move || tail.with(Vec::is_empty),
            || {
                text(locale::text("diagnostics.log.empty"))
                    .text_sm()
                    .text_color(move || theme().muted_foreground)
            },
        )
        .into_element(),
        action("Clear log", "diagnostics.log.clear", move || {
            logging::clear_log();
            refresh();
        })
        .into_element(),
    ])
}
