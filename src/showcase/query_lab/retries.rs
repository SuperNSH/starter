//! Failure handling: a query that retries with exponential backoff against
//! a server that fails a chosen number of times, and a slow load to cancel.

use std::time::Duration;

use nsh_core::prelude::*;
use nsh_query::{Query, QueryStatus, RetryPolicy, query_client, use_query_manual_opts};

use super::api::{self, LabError};
use super::parts::{self, action, actions, key, lab_card, note, readout, status_badge, tf, tr};
use crate::store::locale;
use crate::ui;

/// The retry policy the card shows: three retries, 500 ms doubling.
fn policy() -> RetryPolicy {
    RetryPolicy::new(3)
        .with_delay(500)
        .with_exponential_backoff()
}

/// The retry card.
pub fn retry_card() -> impl IntoElement {
    let server = api::server();
    let failures = signal(server.with_untracked(|s| f64::from(s.fail_first)));
    // The slider and the steppers both write the server's switch.
    effect(move || api::set_fail_first(failures.get() as u32));
    let step = move |by: i32| {
        failures.update(|f| *f = (*f + f64::from(by)).clamp(0.0, 5.0));
    };
    let query: Query<String, LabError> =
        use_query_manual_opts(key(["flaky"]), parts::options().retry(policy()), |_| {
            api::flaky()
        });
    let delays = {
        let policy = policy();
        (0..policy.max_retries)
            .map(|attempt| format!("{} ms", policy.delay_for_attempt(attempt)))
            .collect::<Vec<_>>()
            .join(", ")
    };
    lab_card(
        "query_lab-retries",
        "query_lab.retries.title",
        "query_lab.retries.note",
    )
    .child(
        view()
            .gap_1()
            .child(note(move || {
                tf!("query_lab.retries.failures", n = failures.get() as u32)
            }))
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .gap_2()
                    .child(action("−", "Fewer failures", false, move || step(-1)))
                    .child(
                        view()
                            .flex_1()
                            .child(ui::controls::slider(failures, 0.0, 5.0)),
                    )
                    .child(action("+", "More failures", false, move || step(1))),
            ),
    )
    .child(note(move || {
        tf!("query_lab.retries.backoff", delays = delays.clone())
    }))
    .child(
        view()
            .flex_row()
            .items_center()
            .gap_2()
            .child(status_badge(move || query.status()))
            .child(note(move || {
                tf!("query_lab.retries.failed", n = query.failure_count())
            })),
    )
    .child(readout("query_lab-retry-result", move || {
        match (query.data(), query.error()) {
            (_, Some(error)) if query.status() == QueryStatus::Failure => {
                tf!("query_lab.retries.gave_up", error = error.0)
            }
            (Some(done), _) => done,
            _ => tr("query_lab.retries.not_run"),
        }
    }))
    .child(each(
        move || server.with(|s| s.attempt_log.clone()),
        |line: &String| line.clone(),
        |line: ReadSignal<String>, _| note(move || line.get()),
    ))
    .child(actions([action(
        locale::text("query_lab.retries.run"),
        "Run flaky query",
        move || query.is_fetching(),
        move || {
            api::start_run();
            query.refetch();
        },
    )]))
}

/// The cancellation card.
pub fn cancel_card(clock: parts::Clock) -> impl IntoElement {
    let server = api::server();
    let started = signal(0_u64);
    let cancelled = signal(false);
    let query: Query<String, LabError> =
        use_query_manual_opts(key(["slow"]), parts::options(), |ctx| api::slow(ctx.signal));
    lab_card(
        "query_lab-cancel",
        "query_lab.cancel.title",
        "query_lab.cancel.note",
    )
    .child(
        view()
            .flex_row()
            .items_center()
            .gap_2()
            .child(status_badge(move || query.status()))
            .child(note(move || {
                if query.is_fetching() {
                    tf!(
                        "query_lab.cancel.loading",
                        s = clock.now().saturating_sub(started.get()) / 1000
                    )
                } else if cancelled.get() {
                    tr("query_lab.status.cancelled")
                } else {
                    String::new()
                }
            })),
    )
    .child(readout("query_lab-slow-result", move || {
        query
            .data()
            .unwrap_or_else(|| tr("query_lab.cancel.no_report"))
    }))
    .child(note(move || {
        tf!(
            "query_lab.cancel.finished",
            n = server.with(|s| s.slow_done)
        )
    }))
    .child(actions([
        action(
            locale::text("query_lab.cancel.start"),
            "Start slow load",
            move || query.is_fetching(),
            move || {
                started.set(nsh_core::time::unix_ms() as u64);
                cancelled.set(false);
                query.refetch();
            },
        ),
        action(
            locale::text("query_lab.cancel.cancel"),
            "Cancel slow load",
            move || !query.is_fetching(),
            move || {
                query_client().cancel(key(["slow"]));
                cancelled.set(true);
            },
        ),
    ]))
    .child(note(move || {
        tf!(
            "query_lab.cancel.takes",
            s = Duration::from_millis(api::SLOW_MS).as_secs()
        )
    }))
}
