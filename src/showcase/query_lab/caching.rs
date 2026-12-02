//! Freshness: a query whose stale time is a knob, mounted and unmounted to
//! show a fresh cache serving a mount, and a query that polls on an interval.

use std::time::Duration;

use nsh_core::prelude::*;
use nsh_query::{Query, query_client, use_query_with};

use super::api::{self, LabError};
use super::parts::{
    self, Clock, action, actions, key, lab_card, note, readout, status_badge, tf, tr,
};
use crate::store::locale;
use crate::ui;

/// The stale times to pick from, in seconds.
const STALE: [(u64, &str); 3] = [(0, "0 s"), (5, "5 s"), (30, "30 s")];

fn stale_key(stale: u64) -> nsh_query::QueryKey {
    key(["clock", &format!("{stale}s")])
}

/// The observed clock read: its data, freshness and buttons.
fn clock_observer(clock: Clock, stale: u64) -> AnyElement {
    let query: Query<(u64, u64), LabError> = use_query_with(
        stale_key(stale),
        parts::options().stale_time(Duration::from_secs(stale)),
        |_| api::snapshot(),
    );
    view()
        .gap_2()
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_2()
                .child(status_badge(move || query.status()))
                .child(dynamic(move || {
                    clock.now();
                    let fresh = query.data().is_some() && !query.is_stale();
                    ui::layout::badge(
                        locale::text(if fresh {
                            "query_lab.fresh"
                        } else {
                            "query_lab.stale"
                        }),
                        if fresh {
                            ui::layout::BadgeTone::Success
                        } else {
                            ui::layout::BadgeTone::Warning
                        },
                    )
                })),
        )
        .child(readout("query_lab-clock-read", move || {
            match query.data() {
                Some((read, _)) => tf!("query_lab.stale_card.read", n = read),
                None => tr("query_lab.stale_card.nothing"),
            }
        }))
        .child(note(move || {
            tf!(
                "query_lab.stale_card.loaded",
                age = parts::age(clock.now(), query.data_updated_at())
            )
        }))
        .child(actions([
            action(
                locale::text("query_lab.refetch"),
                "Refetch clock",
                false,
                move || query.refetch(),
            ),
            action(
                locale::text("query_lab.invalidate"),
                "Invalidate clock",
                false,
                move || query_client().invalidate(stale_key(stale)),
            ),
        ]))
        .into_element()
}

/// The stale time card.
pub fn stale_card(clock: Clock) -> impl IntoElement {
    let stale = signal(30_u64);
    let mounted = signal(true);
    let server = api::server();
    lab_card(
        "query_lab-stale",
        "query_lab.stale_card.title",
        "query_lab.stale_card.note",
    )
    .child(
        view()
            .flex_row()
            .flex_wrap()
            .items_center()
            .gap_2()
            .child(note(|| tr("query_lab.stale_card.after")))
            .children(STALE.map(|(secs, label)| {
                ui::button::choice_button(
                    label,
                    label,
                    move || stale.get() == secs,
                    false,
                    move || stale.set(secs),
                )
            })),
    )
    .child(ui::controls::switch_row_with(
        locale::text("query_lab.stale_card.mounted"),
        move || mounted.get(),
        move |on| mounted.set(on),
        "Observer mounted",
    ))
    .child(dynamic(move || {
        let (secs, on) = (stale.get(), mounted.get());
        untracked(|| {
            if on {
                clock_observer(clock, secs)
            } else {
                note(|| tr("query_lab.stale_card.unmounted")).into_element()
            }
        })
    }))
    .child(note(move || {
        tf!(
            "query_lab.stale_card.served",
            n = server.with(|s| s.snapshots)
        )
    }))
}

/// The polling observer for one interval, or none while polling is off.
fn poller(every: Option<u64>) -> AnyElement {
    let options = match every {
        Some(secs) => parts::options()
            .stale_time(Duration::ZERO)
            .refetch_interval(Duration::from_secs(secs))
            .refetch_interval_in_background(true),
        None => parts::options().stale_time(Duration::ZERO),
    };
    let query: Query<(u64, f64), LabError> =
        use_query_with(key(["poll"]), options, |_| api::poll());
    readout("query_lab-poll-value", move || match query.data() {
        Some((n, price)) => tf!(
            "query_lab.polling.value",
            n = n,
            price = format!("{price:.2}")
        ),
        None => tr("query_lab.polling.waiting"),
    })
    .into_element()
}

/// The polling card.
pub fn polling_card() -> impl IntoElement {
    let on = signal(false);
    let every = signal(1_u64);
    let server = api::server();
    lab_card(
        "query_lab-polling",
        "query_lab.polling.title",
        "query_lab.polling.note",
    )
    .child(ui::controls::switch_row_with(
        locale::text("query_lab.polling.title"),
        move || on.get(),
        move |next| on.set(next),
        "Polling",
    ))
    .child(
        view()
            .flex_row()
            .items_center()
            .gap_2()
            .child(note(|| tr("query_lab.polling.every")))
            .children([(1_u64, "1 s"), (3, "3 s")].map(|(secs, label)| {
                ui::button::choice_button(
                    label,
                    if secs == 1 { "Every 1 s" } else { "Every 3 s" },
                    move || every.get() == secs,
                    false,
                    move || every.set(secs),
                )
            })),
    )
    .child(dynamic(move || {
        let interval = on.get().then(|| every.get());
        untracked(|| poller(interval))
    }))
    .child(note(move || {
        tf!("query_lab.polling.answered", n = server.with(|s| s.polls))
    }))
}
