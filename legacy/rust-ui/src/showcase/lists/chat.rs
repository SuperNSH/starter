use crate::ui::button::{ButtonSize, ButtonVariant, button_with};
use crate::ui::field::text_field;
use nsh_base::theme;
use nsh_core::{element::SubmitBehavior, prelude::*};

use super::{heading, note};
use crate::store::locale;

const LINES: [&str; 6] = [
    "Did the build go out?",
    "Yes, 2.4 is live on both stores",
    "Crash rate?",
    "Flat at 0.02 %",
    "The list scrolls so much smoother now",
    "Recycling plus native layout, no JS per frame",
];

pub const PAGE: u32 = 15;

pub const OLDEST: u32 = 1;

pub const ROOM_END: u32 = 300;

pub const WINDOW_TOP: u32 = 280;

pub const WINDOW_BOTTOM: u32 = 240;

#[derive(Clone, PartialEq)]
struct Message {
    id: u32,
    body: String,
    mine: bool,
}

fn history(id: u32) -> Message {
    Message {
        id,
        body: LINES[(id as usize) % LINES.len()].to_owned(),
        mine: id.is_multiple_of(3),
    }
}

pub fn older_page(held: u32) -> Vec<u32> {
    let first = held.saturating_sub(PAGE).max(OLDEST);
    (first..held).rev().collect()
}

pub fn newer_page(held: u32, ceiling: u32) -> Vec<u32> {
    let last = held.saturating_add(PAGE).min(ceiling);
    ((held + 1)..=last).rev().collect()
}

fn bubble(message: Memo<Message>) -> impl IntoElement {
    let mine = move || message.get().mine;
    let theirs = move || !mine();
    view()
        .style_when(mine, |v| v.self_end().items_end())
        .style_when(theirs, |v| v.self_start().items_start())
        .max_w(relative(0.78))
        .child(
            view()
                .px(px(14.0))
                .py(px(8.0))
                .rounded_lg()
                .style_when(mine, |v| v.bg(move || theme().primary).rounded_br(px(4.0)))
                .style_when(theirs, |v| {
                    v.bg(move || theme().card)
                        .border_1()
                        .border_color(move || theme().border)
                        .rounded_bl(px(4.0))
                })
                .child(
                    text(move || message.get().body.clone())
                        .text_sm()
                        .text_color(move || {
                            if mine() {
                                theme().primary_foreground
                            } else {
                                theme().card_foreground
                            }
                        }),
                ),
        )
        .child(
            text(move || format!("msg {}", message.get().id))
                .px_1()
                .text_xs()
                .tabular_nums()
                .text_color(move || theme().muted_foreground),
        )
}

#[component]
pub fn ChatDemo() -> impl IntoElement {
    let older_until = stored(WINDOW_BOTTOM);
    let newer_until = stored(WINDOW_TOP);
    let received = stored(ROOM_END);
    let messages = signal(
        (WINDOW_BOTTOM..=WINDOW_TOP)
            .rev()
            .map(history)
            .collect::<Vec<_>>(),
    );
    let draft = signal(String::new());
    let send = move || {
        let body = draft.get_untracked().trim().to_owned();
        if body.is_empty() {
            return;
        }
        draft.set(String::new());
        let id = received.with(|last| {
            *last += 1;
            *last
        });
        let held = newer_until.with(|until| std::mem::replace(until, id));
        messages.update(|m| {
            m.splice(0..0, ((held + 1)..id).rev().map(history));
            m.insert(
                0,
                Message {
                    id,
                    body,
                    mine: true,
                },
            )
        });
    };
    let receive = move |_: &()| {
        received.with(|last| {
            *last += 1;
        });
    };
    let load_older = move |_: &()| {
        let held = older_until.with(|until| *until);
        let page = older_page(held);
        if page.is_empty() {
            return;
        }
        older_until.with(|until| *until = page[page.len() - 1]);
        messages.update(|m| m.extend(page.into_iter().map(history)));
    };
    let load_newer = move |_: &()| {
        let ceiling = received.with(|last| *last);
        let held = newer_until.with(|until| *until);
        let page = newer_page(held, ceiling);
        if page.is_empty() {
            return;
        }
        newer_until.with(|until| *until = page[0]);
        messages.update(|m| {
            m.splice(0..0, page.into_iter().map(history));
        });
    };
    let list_ref = element_ref();
    let room = list(
        move || messages.with(Vec::len),
        move |at| {
            let message = computed(move || {
                messages.with(|m| {
                    m.get(at.index()).cloned().unwrap_or(Message {
                        id: 0,
                        body: String::new(),
                        mine: false,
                    })
                })
            });
            bubble(message)
        },
    )
    .test_id("chat-list")
    .keys(move || messages.with(|m| m.iter().map(|m| m.id).collect::<Vec<_>>()))
    .inverted()
    .estimated_item_size(px(56.0))
    .row_gap(px(6.0))
    .content_padding_x(px(4.0))
    .on_load_more(load_older)
    .on_load_more_at_start(load_newer)
    .flex_1()
    .element_ref(&list_ref);
    view()
        .flex_1()
        .gap_2()
        .child(heading("lists.chat.title").child(note("lists.chat.note")))
        .child(room)
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_2()
                .pb_2()
                .child(button_with(
                    locale::text("lists.chat.receive"),
                    ButtonVariant::Secondary,
                    ButtonSize::Small,
                    false,
                    Some("Receive a message"),
                    move || receive(&()),
                ))
                .child(button_with(
                    locale::text("lists.chat.latest"),
                    ButtonVariant::Outline,
                    ButtonSize::Small,
                    false,
                    Some("Latest message"),
                    move || list_ref.scroll_to_index(0, percentage(0.0), px(0.0), false),
                ))
                .child(
                    text_field(draft, "Message")
                        .placeholder(locale::text("lists.chat.message"))
                        .test_id("chat-draft")
                        .on_submit(move |_: &str| send())
                        .submit_behavior(SubmitBehavior::Submit)
                        .flex_1()
                        .h(px(40.0))
                        .rounded_full(),
                )
                .child(button_with(
                    "↑",
                    ButtonVariant::Primary,
                    ButtonSize::Small,
                    false,
                    Some("Send"),
                    send,
                )),
        )
}
