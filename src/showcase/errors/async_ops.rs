//! Async failures on the app clock: a load that retries with exponential
//! backoff, and a call raced against a timeout.

use std::time::Duration;

use nsh_core::prelude::*;
use rust_i18n::t;

use super::log::Log;
use crate::store::locale;
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    controls::switch_row_with,
    text,
};

/// Tries before the load gives up.
pub const ATTEMPTS: u32 = 4;
/// How long one attempt of the fake load takes.
const ATTEMPT_TIME: Duration = Duration::from_millis(400);
/// How long the fake slow service takes to answer.
const SLOW_SERVICE: Duration = Duration::from_secs(5);

/// The wait after failed attempt `n` (1-based): 0.5 s, doubling.
pub fn backoff(n: u32) -> Duration {
    Duration::from_millis(500 << n.saturating_sub(1).min(8))
}

#[derive(Clone, Debug, PartialEq)]
enum Load {
    Idle,
    Trying(u32),
    Waiting { failed: u32, wait: Duration },
    Loaded { attempts: u32 },
    GaveUp,
}

/// The load with retry: it fails twice, then succeeds (or always fails).
pub fn retry(log: Log) -> impl IntoElement {
    let state = signal(Load::Idle);
    let always_fail = signal(false);
    let run = stored(0_u64);
    let load = move || {
        // A new load replaces one under way: the old task sees the bump.
        let me = run.with(|n| {
            *n += 1;
            *n
        });
        let failing = always_fail.get_untracked();
        spawn(async move {
            for attempt in 1..=ATTEMPTS {
                if run.get() != me {
                    return;
                }
                state.set(Load::Trying(attempt));
                timer(ATTEMPT_TIME).await;
                if run.get() != me {
                    return;
                }
                if !failing && attempt > 2 {
                    state.set(Load::Loaded { attempts: attempt });
                    return;
                }
                log.record(
                    "report.load",
                    format!("Attempt {attempt} failed: 503 Service Unavailable"),
                    "Inline",
                );
                if attempt == ATTEMPTS {
                    state.set(Load::GaveUp);
                    return;
                }
                let wait = backoff(attempt);
                state.set(Load::Waiting {
                    failed: attempt,
                    wait,
                });
                timer(wait).await;
            }
        });
    };
    let busy = move || matches!(state.get(), Load::Trying(_) | Load::Waiting { .. });
    view()
        .gap_3()
        .child(switch_row_with(
            locale::text("errors.retry.always_fail"),
            always_fail,
            move |next| always_fail.set(next),
            "Always fail",
        ))
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap_3()
                .child(button_with(
                    move || {
                        SharedString::from(locale::text(if state.get() == Load::GaveUp {
                            "errors.retry.retry"
                        } else {
                            "errors.retry.load"
                        })())
                    },
                    ButtonVariant::Primary,
                    ButtonSize::Medium,
                    busy,
                    None,
                    load,
                ))
                .child(text::body(move || {
                    locale::app_locale();
                    match state.get() {
                        Load::Idle => t!("errors.retry.idle"),
                        Load::Trying(n) => t!("errors.retry.trying", n = n, total = ATTEMPTS),
                        Load::Waiting { failed, wait } => t!(
                            "errors.retry.waiting",
                            n = failed,
                            wait = format!("{:.1}", wait.as_secs_f32())
                        ),
                        Load::Loaded { attempts } => t!("errors.retry.loaded", n = attempts),
                        Load::GaveUp => t!("errors.retry.gave_up", n = ATTEMPTS),
                    }
                    .to_string()
                })),
        )
}

#[derive(Clone, Debug, PartialEq)]
enum Call {
    Idle,
    Pending(Duration),
    Answered,
    TimedOut(Duration),
}

/// A call to a 5-second service raced against its timeout.
pub fn timeout(log: Log) -> impl IntoElement {
    let state = signal(Call::Idle);
    let run = stored(0_u64);
    let call = move |limit: Duration| {
        move || {
            let me = run.with(|n| {
                *n += 1;
                *n
            });
            state.set(Call::Pending(limit));
            // Two tasks race; the first to finish while this call is
            // still the current one decides it.
            spawn(async move {
                timer(SLOW_SERVICE).await;
                if run.get() == me && matches!(state.get_untracked(), Call::Pending(_)) {
                    state.set(Call::Answered);
                }
            });
            spawn(async move {
                timer(limit).await;
                if run.get() == me && matches!(state.get_untracked(), Call::Pending(_)) {
                    state.set(Call::TimedOut(limit));
                    log.record(
                        "timeout",
                        format!("The service did not answer within {} s", limit.as_secs()),
                        "Inline",
                    );
                }
            });
        }
    };
    let pending = move || matches!(state.get(), Call::Pending(_));
    view()
        .gap_3()
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .gap_2()
                .child(button_with(
                    locale::text("errors.timeout.call_2"),
                    ButtonVariant::Outline,
                    ButtonSize::Medium,
                    pending,
                    None,
                    call(Duration::from_secs(2)),
                ))
                .child(button_with(
                    locale::text("errors.timeout.call_8"),
                    ButtonVariant::Outline,
                    ButtonSize::Medium,
                    pending,
                    None,
                    call(Duration::from_secs(8)),
                )),
        )
        .child(text::body(move || {
            locale::app_locale();
            match state.get() {
                Call::Idle => t!("errors.timeout.idle"),
                Call::Pending(limit) => t!("errors.timeout.pending", n = limit.as_secs()),
                Call::Answered => t!("errors.timeout.answered"),
                Call::TimedOut(limit) => t!("errors.timeout.timed_out", n = limit.as_secs()),
            }
            .to_string()
        }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn backoff_doubles_from_half_a_second() {
        let waits: Vec<u64> = (1..=4).map(|n| backoff(n).as_millis() as u64).collect();
        assert_eq!(waits, vec![500, 1000, 2000, 4000]);
    }
}
