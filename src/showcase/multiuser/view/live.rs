//! The Live panel: the switch into Live mode, the server address and the
//! name this instance joins with, Connect and Disconnect, the link's
//! status and counters, and who else is in the room.

use nsh_base::theme;
use nsh_core::element::View;
use nsh_core::prelude::*;

use super::super::live::Status;
use super::super::session::Session;
use super::{peer_tint, readout};
use crate::ui::button::{ButtonSize, ButtonVariant, button_with};
use crate::ui::layout::card;
use crate::ui::{controls, field, text};

/// What the status line says about `s`'s link.
fn status_line(s: &Session) -> String {
    let link = &s.link;
    match &link.status {
        Status::Off => {
            "Not connected. Start the server with `just collab-server`, then connect.".into()
        }
        Status::Offline => "Working offline · edits wait for the room".into(),
        Status::Connecting => format!("Connecting to {}…", link.url.trim()),
        Status::Joining => "Joining the room…".into(),
        Status::Connected => match link.remotes.len() {
            0 => "Connected · nobody else in the room yet".into(),
            1 => "Connected · 1 other person in the room".into(),
            n => format!("Connected · {n} other people in the room"),
        },
        Status::Waiting { attempt, at, why } => format!(
            "Reconnecting in {:.1} s (attempt {attempt}) · {why}",
            at.saturating_sub(s.now) as f32 / 1000.0
        ),
        Status::Refused(why) => format!("Cannot connect: {why}"),
    }
}

/// The room's other people: name, activity and where they point.
fn roster(session: Signal<Session>) -> impl IntoElement {
    let rows = computed(move || {
        session.with(|s| {
            s.link
                .remotes
                .iter()
                .map(|r| {
                    let state = if s.link.active(r, s.now) {
                        "active"
                    } else {
                        "idle"
                    };
                    let at = r.cursor.map_or(String::new(), |(x, y)| {
                        format!(" · pointing at {}, {}", x.round() as i32, y.round() as i32)
                    });
                    (r.peer.color, format!("{} · {state}{at}", r.peer.name))
                })
                .collect::<Vec<_>>()
        })
    });
    dynamic(move || {
        view()
            .flex_col()
            .gap_1()
            .children(rows.get().into_iter().map(|(tint, line)| {
                view()
                    .flex_row()
                    .items_center()
                    .gap_2()
                    .child(
                        view()
                            .size(px(10.0))
                            .rounded_full()
                            .bg(move || peer_tint(tint)),
                    )
                    .child(text(line).text_sm().text_color(move || theme().foreground))
            }))
    })
}

pub(super) fn panel(session: Signal<Session>) -> View {
    let (url, name) = session.with_untracked(|s| (s.link.url.clone(), s.link.name.clone()));
    let url = signal(url);
    let name = signal(name);
    let shown = signal(false);
    let wanted = computed(move || session.with(|s| s.link.wanted));
    let connect = move || {
        session.update(|s| {
            s.link.url = url.get_untracked();
            s.link.name = name.get_untracked().trim().to_owned();
            s.link.wanted = true;
            s.link.status = Status::Off;
        })
    };
    let disconnect = move || session.update(|s| s.link.wanted = false);
    card()
        .test_id("mu-live")
        .child(text::section_title("Live sync"))
        .child(controls::switch_row_with(
            "Live mode",
            move || shown.get(),
            move |next| {
                shown.set(next);
                if !next {
                    disconnect();
                }
            },
            "Live mode",
        ))
        .child(when(
            move || shown.get(),
            move || {
                view()
                    .flex_col()
                    .gap_3()
                    .child(
                        view()
                            .flex_row()
                            .flex_wrap()
                            .gap_2()
                            .child(
                                field::text_field(url, "Server URL")
                                    .test_id("mu-live-url")
                                    .flex_1()
                                    .min_w(px(220.0)),
                            )
                            .child(
                                field::text_field(name, "Your name")
                                    .test_id("mu-live-name")
                                    .w(px(160.0)),
                            ),
                    )
                    .child(
                        view()
                            .flex_row()
                            .gap_2()
                            .child(button_with(
                                "Connect",
                                ButtonVariant::Primary,
                                ButtonSize::Small,
                                move || wanted.get(),
                                Some("Connect to server"),
                                connect,
                            ))
                            .child(button_with(
                                "Disconnect",
                                ButtonVariant::Outline,
                                ButtonSize::Small,
                                move || !wanted.get(),
                                Some("Disconnect from server"),
                                disconnect,
                            )),
                    )
                    .child(readout("mu-live-status", move || session.with(status_line)))
                    .child(readout("mu-live-counts", move || {
                        session.with(|s| {
                            let l = &s.link;
                            format!(
                                "{} queued · {} sent · {} received · {} replayed",
                                l.queue.len(),
                                l.sent,
                                l.received,
                                l.replayed
                            )
                        })
                    }))
                    .child(roster(session))
                    .child(text::muted(
                        "Open this page in a second app window on the same room: edits and cursors cross live. The demo peers keep running in this window only: their edits never reach the room. Switch them off under Network.",
                    ))
                    .into_element()
            },
        ))
}
