//! The panels around the board: who is here, the conflict demo, the
//! simulated network's controls and counters, and the replicas' state.

use nsh_base::theme;
use nsh_core::element::View;
use nsh_core::prelude::*;

use super::super::model::PeerId;
use super::super::session::{NAMES, Session};
use super::{peer_tint, readout};
use crate::ui::button::{ButtonSize, ButtonVariant, button_with, choice_button};
use crate::ui::layout::{BadgeTone, badge, card};
use crate::ui::{controls, text};

const FOLLOW_NAMES: [&str; 4] = ["", "Follow Ada", "Follow Ben", "Follow Cy"];

const LATENCIES: [(u32, &str); 4] = [
    (0, "0 ms"),
    (120, "120 ms"),
    (600, "600 ms"),
    (1500, "1500 ms"),
];

const DROPS: [(u32, &str); 3] = [(0, "No loss"), (10, "10 % loss"), (30, "30 % loss")];

/// A peer's avatar: their initial on their color.
fn avatar(peer: PeerId) -> impl IntoElement {
    view()
        .size(px(32.0))
        .rounded_full()
        .items_center()
        .justify_center()
        .bg(move || peer_tint(peer))
        .child(
            text(&NAMES[peer as usize][..1])
                .text_sm()
                .font_weight(FontWeight::SEMIBOLD)
                .text_color(move || theme().background),
        )
}

/// The presence bar: everyone in the session, whether they are active,
/// and a follow button that keeps the view on a peer's cursor.
pub(super) fn presence(session: Signal<Session>) -> impl IntoElement {
    let following = computed(move || session.with(|s| s.follow));
    let offline = computed(move || session.with(|s| s.net.offline()));
    card()
        .test_id("mu-presence")
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .gap_4()
                .children((0..NAMES.len() as PeerId).map(move |peer| {
                    let active = computed(move || session.with(|s| s.active(peer)));
                    let state = move || {
                        if peer > 0 && offline.get() {
                            "unreachable"
                        } else if active.get() {
                            "active"
                        } else {
                            "idle"
                        }
                    };
                    view()
                        .flex_row()
                        .items_center()
                        .gap_2()
                        .child(avatar(peer))
                        .child(
                            view()
                                .flex_col()
                                .child(text::body(NAMES[peer as usize]))
                                .child(
                                    text(move || format!("{} · {}", NAMES[peer as usize], state()))
                                        .text_xs()
                                        .text_color(move || {
                                            if active.get() {
                                                crate::ui::tokens::success()
                                            } else {
                                                theme().muted_foreground
                                            }
                                        }),
                                ),
                        )
                        .child(when(
                            move || peer > 0,
                            move || {
                                choice_button(
                                    move || {
                                        if following.get() == Some(peer) {
                                            "Following"
                                        } else {
                                            "Follow"
                                        }
                                    },
                                    FOLLOW_NAMES[peer as usize],
                                    move || following.get() == Some(peer),
                                    false,
                                    move || {
                                        session.update(|s| {
                                            s.follow = if s.follow == Some(peer) {
                                                None
                                            } else {
                                                Some(peer)
                                            };
                                        })
                                    },
                                )
                            },
                        ))
                })),
        )
        .child(readout("mu-follow", move || match following.get() {
            Some(p) => format!(
                "Following {}: the view keeps their cursor centered. Drag the board to stop.",
                NAMES[p as usize]
            ),
            None => "Follow a peer to keep their cursor in view.".to_owned(),
        }))
}

/// The conflict demo: a button, then what each peer wrote and how every
/// replica settled it.
pub(super) fn conflict(session: Signal<Session>) -> impl IntoElement {
    let story = computed(move || {
        session.with(|s| {
            let c = s.conflict.as_ref()?;
            let [a, b] = &c.writes;
            let wrote = format!(
                "{} wrote “{}” ({}) while {} wrote “{}” ({}), before either saw the other's edit.",
                NAMES[a.0 as usize],
                a.2,
                a.1.label(),
                NAMES[b.0 as usize],
                b.2,
                b.1.label()
            );
            let (win, lose) = if c.winner() == a { (a, b) } else { (b, a) };
            let why = if win.1.clock == lose.1.clock {
                "equal clocks, so the higher peer id breaks the tie"
            } else {
                "it carries the later Lamport clock"
            };
            let outcome = if s.conflict_settled() {
                format!(
                    "Resolved on every replica: “{}” wins, {why}. {}'s move and {}'s color both stay, since they write other registers.",
                    win.2, NAMES[a.0 as usize], NAMES[b.0 as usize]
                )
            } else {
                "Resolving: the writes are still on their way to some replicas.".to_owned()
            };
            Some((wrote, outcome))
        })
    });
    crate::ui::layout::section(
        "Conflict demo",
        view()
            .flex_col()
            .gap_3()
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_3()
                    .child(button_with(
                        "Run conflict demo",
                        ButtonVariant::Outline,
                        ButtonSize::Small,
                        false,
                        None,
                        move || session.update(Session::run_conflict),
                    ))
                    .child(text::muted("Ada and Ben edit one note at the same moment.")),
            )
            .child(when(
                move || story.with(Option::is_some),
                move || {
                    card()
                        .test_id("mu-conflict")
                        .child(readout("mu-conflict-writes", move || {
                            story.with(|s| s.as_ref().map(|s| s.0.clone()).unwrap_or_default())
                        }))
                        .child(
                            text(move || {
                                story.with(|s| s.as_ref().map(|s| s.1.clone()).unwrap_or_default())
                            })
                            .text_sm()
                            .text_color(move || theme().foreground)
                            .test_id("mu-conflict-outcome"),
                        )
                },
            )),
    )
}

/// A row of preset buttons for one slider's setting.
fn presets(value: Signal<f64>, options: &'static [(u32, &'static str)]) -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .gap_2()
        .children(options.iter().map(move |&(preset, label)| {
            choice_button(
                label,
                label,
                move || value.get() as u32 == preset,
                false,
                move || value.set(preset as f64),
            )
        }))
}

/// The network simulator: latency, loss, the offline switch, the demo
/// peers' switch and the counters.
pub(super) fn network(session: Signal<Session>) -> View {
    let latency = signal(120.0_f64);
    let loss = signal(0.0_f64);
    // The sliders and the presets write the same setting.
    effect(move || {
        let ms = latency.get() as u32;
        session.update(|s| s.net.latency_ms = ms);
    });
    effect(move || {
        let pct = loss.get() as u32;
        session.update(|s| s.net.drop_pct = pct);
    });
    let offline = computed(move || session.with(|s| s.net.offline()));
    let live = computed(move || session.with(|s| s.live));
    let stats = computed(move || session.with(|s| s.net.stats));
    let queue = computed(move || {
        session.with(|s| {
            if s.net.offline() {
                format!(
                    "Offline · {} local ops queued · {} incoming held",
                    s.net.outbox_len(),
                    s.net.held_len()
                )
            } else {
                format!("Online · {} messages in flight", s.net.ops_pending())
            }
        })
    });
    card()
        .test_id("mu-network")
        .child(text::section_title("Network"))
        .child(readout("mu-latency", move || {
            session.with(|s| format!("Latency {} ms", s.net.latency_ms))
        }))
        .child(controls::slider(latency, 0.0, 1500.0))
        .child(presets(latency, &LATENCIES))
        .child(readout("mu-loss", move || {
            session.with(|s| format!("Packet loss {} %", s.net.drop_pct))
        }))
        .child(controls::slider(loss, 0.0, 50.0))
        .child(presets(loss, &DROPS))
        .child(controls::switch_row_with(
            "Work offline",
            move || offline.get(),
            move |next| session.update(|s| s.set_offline(next)),
            "Work offline",
        ))
        .child(controls::switch_row_with(
            "Demo peers live",
            move || live.get(),
            move |next| session.update(|s| s.live = next),
            "Demo peers live",
        ))
        .child(readout("mu-queue", move || queue.get()))
        .child(readout("mu-stats", move || {
            let s = stats.get();
            format!(
                "{} sent · {} delivered · {} dropped and resent · {} duplicates ignored · {} replayed",
                s.sent, s.delivered, s.dropped, s.duplicated, s.replayed
            )
        }))
}

/// Every replica's board size and whether it matches the local one.
pub(super) fn replicas(session: Signal<Session>) -> View {
    let agreement = computed(move || {
        session.with(|s| {
            let n = s.replicas.len();
            if s.agreed() {
                format!("All {n} replicas agree")
            } else {
                format!(
                    "{} of {n} replicas differ from yours · syncing",
                    s.differing()
                )
            }
        })
    });
    card()
        .test_id("mu-replicas")
        .child(text::section_title("Replicas"))
        .child(readout("mu-agreement", move || agreement.get()))
        .children((0..NAMES.len()).map(move |r| {
            let row = computed(move || {
                session.with(|s| {
                    let replica = &s.replicas[r];
                    let same = replica.digest() == s.me().digest();
                    (replica.items().len(), replica.ops_seen(), same)
                })
            });
            view()
                .flex_row()
                .items_center()
                .gap_2()
                .child(
                    view()
                        .size(px(10.0))
                        .rounded_full()
                        .bg(move || peer_tint(r as PeerId)),
                )
                .child(
                    text(move || {
                        let (objects, ops) = (row.get().0, row.get().1);
                        format!("{}: {objects} objects · {ops} ops merged", NAMES[r])
                    })
                    .text_sm()
                    .flex_1(),
                )
                .child(
                    when(move || row.get().2, || badge("in sync", BadgeTone::Success))
                        .otherwise(|| badge("behind", BadgeTone::Warning)),
                )
        }))
        .child(text::muted(
            "Each peer merges ops into its own copy. Same ops, any order: the same board.",
        ))
}
