//! The panels around the board: who is here, the conflict demo, the
//! simulated network's controls and counters, and the replicas' state.

use nsh_base::theme;
use nsh_core::element::View;
use nsh_core::prelude::*;

use super::super::model::PeerId;
use super::super::session::{NAMES, Session};
use super::{peer_tint, readout};
use crate::store::locale;
use crate::ui::button::{ButtonSize, ButtonVariant, button_with, choice_button};
use crate::ui::layout::{BadgeTone, badge, card};
use crate::ui::{controls, text};
use rust_i18n::t;

const FOLLOW_NAMES: [&str; 4] = ["", "Follow Ada", "Follow Ben", "Follow Cy"];

/// A preset: its value, its screen-reader name, and its label's string
/// key (none: the name is the label).
type Preset = (u32, &'static str, Option<&'static str>);

const LATENCIES: [Preset; 4] = [
    (0, "0 ms", None),
    (120, "120 ms", None),
    (600, "600 ms", None),
    (1500, "1500 ms", None),
];

const DROPS: [Preset; 3] = [
    (0, "No loss", Some("multiuser.loss.none")),
    (10, "10 % loss", Some("multiuser.loss.10")),
    (30, "30 % loss", Some("multiuser.loss.30")),
];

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
                        locale::text(if peer > 0 && offline.get() {
                            "multiuser.peer.unreachable"
                        } else if active.get() {
                            "multiuser.peer.active"
                        } else {
                            "multiuser.peer.idle"
                        })()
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
                                        SharedString::from(locale::text(
                                            if following.get() == Some(peer) {
                                                "multiuser.following"
                                            } else {
                                                "multiuser.follow"
                                            },
                                        )(
                                        ))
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
        .child(readout("mu-follow", move || {
            locale::app_locale();
            match following.get() {
                Some(p) => t!("multiuser.following_note", name = NAMES[p as usize]).to_string(),
                None => t!("multiuser.follow_hint").to_string(),
            }
        }))
}

/// The conflict demo: a button, then what each peer wrote and how every
/// replica settled it.
pub(super) fn conflict(session: Signal<Session>) -> impl IntoElement {
    let story = computed(move || {
        locale::app_locale();
        session.with(|s| {
            let c = s.conflict.as_ref()?;
            let [a, b] = &c.writes;
            let wrote = t!(
                "multiuser.conflict.wrote",
                a = NAMES[a.0 as usize],
                a_text = a.2,
                a_stamp = a.1.label(),
                b = NAMES[b.0 as usize],
                b_text = b.2,
                b_stamp = b.1.label()
            )
            .to_string();
            let (win, lose) = if c.winner() == a { (a, b) } else { (b, a) };
            let why = if win.1.clock == lose.1.clock {
                t!("multiuser.conflict.tie")
            } else {
                t!("multiuser.conflict.later")
            };
            let outcome = if s.conflict_settled() {
                t!(
                    "multiuser.conflict.resolved",
                    text = win.2,
                    why = why,
                    a = NAMES[a.0 as usize],
                    b = NAMES[b.0 as usize]
                )
                .to_string()
            } else {
                t!("multiuser.conflict.resolving").to_string()
            };
            Some((wrote, outcome))
        })
    });
    crate::ui::layout::section(
        locale::text("multiuser.conflict.title"),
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
                        locale::text("multiuser.conflict.run"),
                        ButtonVariant::Outline,
                        ButtonSize::Small,
                        false,
                        None,
                        move || session.update(Session::run_conflict),
                    ))
                    .child(text::muted(locale::text("multiuser.conflict.note"))),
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
fn presets(value: Signal<f64>, options: &'static [Preset]) -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .gap_2()
        .children(options.iter().map(move |&(preset, name, key)| {
            choice_button(
                move || {
                    SharedString::from(key.map_or_else(|| name.to_owned(), |k| locale::text(k)()))
                },
                name,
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
        locale::app_locale();
        session.with(|s| {
            if s.net.offline() {
                t!(
                    "multiuser.net.offline",
                    queued = s.net.outbox_len(),
                    held = s.net.held_len()
                )
            } else {
                t!("multiuser.net.online", n = s.net.ops_pending())
            }
            .to_string()
        })
    });
    card()
        .test_id("mu-network")
        .child(text::section_title(locale::text("multiuser.net.title")))
        .child(readout("mu-latency", move || {
            locale::app_locale();
            session.with(|s| t!("multiuser.net.latency", ms = s.net.latency_ms).to_string())
        }))
        .child(controls::slider(latency, 0.0, 1500.0))
        .child(presets(latency, &LATENCIES))
        .child(readout("mu-loss", move || {
            locale::app_locale();
            session.with(|s| t!("multiuser.net.loss", pct = s.net.drop_pct).to_string())
        }))
        .child(controls::slider(loss, 0.0, 50.0))
        .child(presets(loss, &DROPS))
        .child(controls::switch_row_with(
            locale::text("multiuser.net.work_offline"),
            move || offline.get(),
            move |next| session.update(|s| s.set_offline(next)),
            "Work offline",
        ))
        .child(controls::switch_row_with(
            locale::text("multiuser.net.peers_live"),
            move || live.get(),
            move |next| session.update(|s| s.live = next),
            "Demo peers live",
        ))
        .child(readout("mu-queue", move || queue.get()))
        .child(readout("mu-stats", move || {
            locale::app_locale();
            let s = stats.get();
            t!(
                "multiuser.net.stats",
                sent = s.sent,
                delivered = s.delivered,
                dropped = s.dropped,
                duplicated = s.duplicated,
                replayed = s.replayed
            )
            .to_string()
        }))
}

/// Every replica's board size and whether it matches the local one.
pub(super) fn replicas(session: Signal<Session>) -> View {
    let agreement = computed(move || {
        locale::app_locale();
        session.with(|s| {
            let n = s.replicas.len();
            if s.agreed() {
                t!("multiuser.replicas.agree", n = n)
            } else {
                t!("multiuser.replicas.differ", differ = s.differing(), n = n)
            }
            .to_string()
        })
    });
    card()
        .test_id("mu-replicas")
        .child(text::section_title(locale::text(
            "multiuser.replicas.title",
        )))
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
                        locale::app_locale();
                        let (objects, ops) = (row.get().0, row.get().1);
                        t!(
                            "multiuser.replicas.row",
                            name = NAMES[r],
                            objects = objects,
                            ops = ops
                        )
                        .to_string()
                    })
                    .text_sm()
                    .flex_1(),
                )
                .child(
                    when(
                        move || row.get().2,
                        || {
                            badge(
                                locale::text("multiuser.replicas.in_sync"),
                                BadgeTone::Success,
                            )
                        },
                    )
                    .otherwise(|| {
                        badge(
                            locale::text("multiuser.replicas.behind"),
                            BadgeTone::Warning,
                        )
                    }),
                )
        }))
        .child(text::muted(locale::text("multiuser.replicas.note")))
}
