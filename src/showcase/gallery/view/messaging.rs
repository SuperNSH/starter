//! The gallery's messaging parts: conversation rows with unread badges, a
//! thread of bubbles with reactions, a typing indicator and a composer
//! whose message gets a reply on the app clock.

use std::time::Duration;

use super::*;

/// One message of the thread.
#[derive(Clone, PartialEq)]
struct Message {
    id: u32,
    mine: bool,
    body: String,
    time: &'static str,
    /// Thumbs-up count, and whether the local user is one of them.
    likes: (u32, bool),
}

fn seed() -> Vec<Message> {
    let m = |id, mine, body: &str, time, likes| Message {
        id,
        mine,
        body: body.into(),
        time,
        likes,
    };
    vec![
        m(
            1,
            false,
            "Morning! Is the build green?",
            "09:12",
            (1, false),
        ),
        m(2, true, "Green on all four platforms.", "09:13", (0, false)),
        m(3, false, "Ship it then 🚀", "09:13", (2, false)),
    ]
}

/// The conversations: name, last line, unread count.
const ROOMS: [(&str, &str, u32); 3] = [
    ("Ada Lovelace", "Ship it then 🚀", 3),
    ("Design", "New icons are in Figma", 12),
    ("Ben", "Thanks!", 0),
];

/// An unread count on a pill; past 9 it reads "9+".
fn unread_badge(count: impl Fn() -> u32 + Copy + 'static) -> impl IntoElement {
    when(
        move || count() > 0,
        move || {
            view()
                .min_w(px(20.0))
                .h(px(20.0))
                .px_1p5()
                .rounded_full()
                .items_center()
                .justify_center()
                .bg(move || theme().primary)
                .child(
                    text(move || {
                        if count() > 9 {
                            "9+".to_owned()
                        } else {
                            count().to_string()
                        }
                    })
                    .text_xs()
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(move || theme().primary_foreground),
                )
        },
    )
}

fn room_row(at: usize, unread: Signal<[u32; 3]>, open: Signal<usize>) -> impl IntoElement {
    let (name, last, _) = ROOMS[at];
    let count = move || unread.with(|u| u[at]);
    nsh_base::button()
        .on_press(move || {
            open.set(at);
            unread.update(|u| u[at] = 0);
        })
        .selected(move || open.get() == at)
        .accessibility_label(name)
        .flex_row()
        .items_center()
        .gap_3()
        .px_3()
        .py_2()
        .rounded(move || theme().radius)
        .hover(|s| s.bg(move || theme().accent))
        .selected_style(|s| s.bg(move || theme().accent))
        .active(|s| s.opacity(0.8))
        .child(avatar::avatar_image(|| None, name, 36.0))
        .child(
            view()
                .flex_1()
                .child(
                    text(name)
                        .text_sm()
                        .font_weight(FontWeight::MEDIUM)
                        .text_color(move || theme().foreground),
                )
                .child(text::muted(last)),
        )
        .child(unread_badge(count))
}

fn bubble(message: Message, thread: Signal<Vec<Message>>) -> impl IntoElement {
    let id = message.id;
    let likes = move || {
        thread.with(|t| {
            t.iter()
                .find(|m| m.id == id)
                .map_or((0, false), |m| m.likes)
        })
    };
    let mine = message.mine;
    let column = view().w_full().gap_1();
    let column = if mine {
        column.items_end()
    } else {
        column.items_start()
    };
    column
        .child(
            view()
                .max_w(px(280.0))
                .px_3()
                .py_2()
                .rounded_xl()
                .bg(move || if mine { theme().primary } else { theme().muted })
                .child(text(message.body.clone()).text_sm().text_color(move || {
                    if mine {
                        theme().primary_foreground
                    } else {
                        theme().foreground
                    }
                })),
        )
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_2()
                .child(
                    text(message.time)
                        .text_xs()
                        .text_color(move || theme().muted_foreground),
                )
                .child(
                    nsh_base::button()
                        .on_press(move || {
                            thread.update(|t| {
                                if let Some(m) = t.iter_mut().find(|m| m.id == id) {
                                    let (n, me) = m.likes;
                                    m.likes = if me { (n - 1, false) } else { (n + 1, true) };
                                }
                            })
                        })
                        .accessibility_label(format!("Like message {id}"))
                        .px_2()
                        .py_0p5()
                        .rounded_full()
                        .border_1()
                        .border_color(move || {
                            if likes().1 {
                                theme().primary
                            } else {
                                theme().border
                            }
                        })
                        .active(|s| s.opacity(0.7))
                        .child(text(move || format!("👍 {}", likes().0)).text_xs()),
                ),
        )
}

/// Three dots that bounce: someone is writing.
fn typing_dots() -> impl IntoElement {
    view()
        .flex_row()
        .gap_1()
        .px_3()
        .py_2()
        .self_start()
        .rounded_xl()
        .bg(move || theme().muted)
        .label("Ada is typing")
        .children((0..3).map(|_| {
            view()
                .size(px(6.0))
                .rounded_full()
                .bg(move || theme().muted_foreground)
                .animate_bounce()
        }))
}

pub(super) fn messaging_section() -> impl IntoElement {
    let unread = signal([3_u32, 12, 0]);
    let open = signal(0_usize);
    let thread = signal(seed());
    let draft = signal(String::new());
    let typing = signal(false);
    let send = move || {
        let body = draft.get_untracked().trim().to_owned();
        if body.is_empty() {
            return;
        }
        thread.update(|t| {
            let id = t.len() as u32 + 1;
            t.push(Message {
                id,
                mine: true,
                body,
                time: "09:20",
                likes: (0, false),
            });
        });
        draft.set(String::new());
        typing.set(true);
        set_timeout(Duration::from_millis(1500), move || {
            batch(|| {
                typing.set(false);
                thread.update(|t| {
                    let id = t.len() as u32 + 1;
                    let body = "Got it, thanks!".to_owned();
                    t.push(Message {
                        id,
                        mine: false,
                        body,
                        time: "09:21",
                        likes: (0, false),
                    });
                });
            })
        });
    };
    layout::section(
        heading("Messaging"),
        view()
            .flex_col()
            .gap_4()
            .child(
                view()
                    .gap_1()
                    .children((0..ROOMS.len()).map(move |at| room_row(at, unread, open))),
            )
            .child(text::muted(move || {
                let total: u32 = unread.with(|u| u.iter().sum());
                let args = [
                    ("room", ROOMS[open.get()].0.to_owned()),
                    ("n", total.to_string()),
                ];
                tf("gallery.messaging.unread", &args)
            }))
            .child(
                layout::card()
                    .test_id("messaging-thread")
                    .child(each(
                        thread,
                        |m: &Message| m.id,
                        move |m, _| bubble(m.get_untracked(), thread),
                    ))
                    .child(when(typing, typing_dots))
                    .child(when(typing, || {
                        text::muted(locale::text("gallery.messaging.typing"))
                    }))
                    .child(
                        view()
                            .flex_row()
                            .items_center()
                            .gap_2()
                            .child(
                                field::text_field(draft, "")
                                    .placeholder(locale::text("gallery.messaging.placeholder"))
                                    .flex_1()
                                    .on_submit(move |_: &str| send()),
                            )
                            .child(button::button_with(
                                locale::text("gallery.messaging.send"),
                                button::ButtonVariant::Primary,
                                button::ButtonSize::Small,
                                move || draft.with(|d| d.trim().is_empty()),
                                Some("Send"),
                                send,
                            )),
                    ),
            ),
    )
}
