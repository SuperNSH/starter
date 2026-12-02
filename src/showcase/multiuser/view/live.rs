//! The Live panel: the switch into Live mode, the server address and the
//! name this instance joins with, Connect and Disconnect, the link's
//! status and counters, and who else is in the room.

use nsh_base::theme;
use nsh_core::element::View;
use nsh_core::prelude::*;

use super::super::live::Status;
use super::super::session::Session;
use super::{peer_tint, readout};
use crate::store::locale;
use crate::ui::button::{ButtonSize, ButtonVariant, button_with};
use crate::ui::layout::card;
use crate::ui::{controls, field, text};
use rust_i18n::t;

/// What the status line says about `s`'s link; the reasons a connection
/// failed stay as the transport gives them.
fn status_line(s: &Session) -> String {
    locale::app_locale();
    let link = &s.link;
    match &link.status {
        Status::Off => t!("multiuser.live.off"),
        Status::Offline => t!("multiuser.live.offline"),
        Status::Connecting => t!("multiuser.live.connecting", url = link.url.trim()),
        Status::Joining => t!("multiuser.live.joining"),
        Status::Connected => match link.remotes.len() {
            0 => t!("multiuser.live.alone"),
            1 => t!("multiuser.live.one"),
            n => t!("multiuser.live.many", n = n),
        },
        Status::Waiting { attempt, at, why } => t!(
            "multiuser.live.waiting",
            secs = format!("{:.1}", at.saturating_sub(s.now) as f32 / 1000.0),
            attempt = attempt,
            why = why
        ),
        Status::Refused(why) => t!("multiuser.live.refused", why = why),
    }
    .to_string()
}

/// The room's other people: name, activity and where they point.
fn roster(session: Signal<Session>) -> impl IntoElement {
    let rows = computed(move || {
        locale::app_locale();
        session.with(|s| {
            s.link
                .remotes
                .iter()
                .map(|r| {
                    let state = t!(if s.link.active(r, s.now) {
                        "multiuser.peer.active"
                    } else {
                        "multiuser.peer.idle"
                    });
                    let at = r.cursor.map_or(String::new(), |(x, y)| {
                        t!(
                            "multiuser.live.pointing",
                            x = x.round() as i32,
                            y = y.round() as i32
                        )
                        .to_string()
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
        .child(text::section_title(locale::text("multiuser.live.title")))
        .child(controls::switch_row_with(
            locale::text("multiuser.live.mode"),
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
                                field::text_field(url, locale::text("multiuser.live.url")())
                                    .test_id("mu-live-url")
                                    .flex_1()
                                    .min_w(px(220.0)),
                            )
                            .child(
                                field::text_field(name, locale::text("multiuser.live.name")())
                                    .test_id("mu-live-name")
                                    .w(px(160.0)),
                            ),
                    )
                    .child(
                        view()
                            .flex_row()
                            .gap_2()
                            .child(button_with(
                                locale::text("multiuser.live.connect"),
                                ButtonVariant::Primary,
                                ButtonSize::Small,
                                move || wanted.get(),
                                Some("Connect to server"),
                                connect,
                            ))
                            .child(button_with(
                                locale::text("multiuser.live.disconnect"),
                                ButtonVariant::Outline,
                                ButtonSize::Small,
                                move || !wanted.get(),
                                Some("Disconnect from server"),
                                disconnect,
                            )),
                    )
                    .child(readout("mu-live-status", move || session.with(status_line)))
                    .child(readout("mu-live-counts", move || {
                        locale::app_locale();
                        session.with(|s| {
                            let l = &s.link;
                            t!(
                                "multiuser.live.counts",
                                queued = l.queue.len(),
                                sent = l.sent,
                                received = l.received,
                                replayed = l.replayed
                            )
                            .to_string()
                        })
                    }))
                    .child(roster(session))
                    .child(text::muted(locale::text("multiuser.live.note")))
                    .into_element()
            },
        ))
}
