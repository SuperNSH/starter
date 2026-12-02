//! The open conversation: its messages in a virtual list that stays at
//! the bottom while a reply streams, or the suggested prompts while it is
//! empty.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::model;
use super::render;
use super::state::{Chat, Message, Role, Status, clock_time};
use crate::store::locale;
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    text,
};

/// The prompts an empty conversation offers.
const SUGGESTIONS: [&str; 4] = [
    "Write a Rust function",
    "Plan my weekend",
    "Show me markdown",
    "Trigger an error",
];

/// The messages, or the suggestions while there are none.
pub fn conversation(chat: Chat) -> impl IntoElement {
    let messages = computed(move || chat.messages());
    let empty = move || messages.with(Vec::is_empty);
    view().flex_1().child(
        when(empty, move || suggestions(chat)).otherwise(move || message_list(chat, messages)),
    )
}

fn suggestions(chat: Chat) -> impl IntoElement {
    view()
        .flex_1()
        .items_center()
        .justify_center()
        .gap_4()
        .p_6()
        .child(text::title(locale::text("ai_chat.empty.title")))
        .child(text::muted(locale::text("ai_chat.empty.note")))
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .justify_center()
                .gap_2()
                .max_w(px(520.0))
                .children(SUGGESTIONS.map(|prompt| {
                    button_with(
                        prompt,
                        ButtonVariant::Outline,
                        ButtonSize::Medium,
                        false,
                        None,
                        move || chat.ask(prompt.to_owned()),
                    )
                })),
        )
}

fn message_list(chat: Chat, messages: Memo<Vec<Message>>) -> impl IntoElement {
    virtual_list(
        move || messages.with(Vec::len),
        move |at| {
            let message = computed(move || messages.with(|m| m.get(at.index()).cloned()));
            let last = computed(move || messages.with(|m| at.index() + 1 == m.len()));
            row(chat, message, last)
        },
    )
    .test_id("ai_chat-messages")
    .keys(move || messages.with(|m| m.iter().map(|m| m.id).collect::<Vec<_>>()))
    // A chat log: it opens at the end and follows the reply as it grows,
    // unless the user scrolled up to read.
    .alignment(ListAlignment::Bottom)
    .follow_end(px(96.0))
    .estimated_item_size(px(96.0))
    .row_gap(px(16.0))
    .content_padding(px(16.0))
    .flex_1()
}

fn row(chat: Chat, message: Memo<Option<Message>>, last: Memo<bool>) -> impl IntoElement {
    let mine = move || message.with(|m| m.as_ref().is_some_and(|m| m.role == Role::User));
    view().w_full().child(
        when(mine, move || user_bubble(message)).otherwise(move || assistant(chat, message, last)),
    )
}

fn user_bubble(message: Memo<Option<Message>>) -> impl IntoElement {
    let field = move |f: fn(&Message) -> String| {
        move || message.with(|m| m.as_ref().map(f).unwrap_or_default())
    };
    view()
        .self_end()
        .items_end()
        .max_w(relative(0.8))
        .gap_1()
        .child(
            view()
                .px(px(14.0))
                .py(px(10.0))
                .rounded_lg()
                .rounded_br(px(4.0))
                .bg(move || theme().primary)
                .child(
                    text(field(|m| m.text.clone()))
                        .text_sm()
                        .text_color(move || theme().primary_foreground),
                ),
        )
        .child(meta(field(|m| {
            format!(
                "{} · {}",
                locale::text("ai_chat.you")(),
                clock_time(m.at_ms)
            )
        })))
}

fn assistant(chat: Chat, message: Memo<Option<Message>>, last: Memo<bool>) -> impl IntoElement {
    let status = move || message.with(|m| m.as_ref().map_or(Status::Done, |m| m.status));
    let thinking = move || status() == Status::Thinking;
    view()
        .w_full()
        .gap_2()
        .child(meta(move || {
            message.with(|m| {
                m.as_ref().map_or_else(String::new, |m| {
                    format!(
                        "{} · {}",
                        model::model(Some(m.model)).title,
                        clock_time(m.at_ms)
                    )
                })
            })
        }))
        .child(when(thinking, typing).otherwise(move || {
            dynamic(move || {
                let text = message.with(|m| m.as_ref().map(|m| m.text.clone()).unwrap_or_default());
                render::blocks(super::markdown::parse(&text))
            })
        }))
        .child(when(
            move || status() == Status::Failed,
            move || failure(chat),
        ))
        .child(when(
            move || matches!(status(), Status::Done | Status::Stopped),
            move || actions(chat, message, last, status),
        ))
}

/// The typing indicator: the model has the prompt, no token yet.
fn typing() -> impl IntoElement {
    view()
        .flex_row()
        .items_center()
        .gap_2()
        .accessible(true)
        .label("Assistant is typing")
        .child(view().flex_row().gap_1().children((0..3).map(|i| {
            view()
                .size(px(6.0))
                .rounded_full()
                .bg(move || theme().muted_foreground)
                .opacity(1.0 - i as f32 * 0.25)
        })))
        .child(text::muted(locale::text("ai_chat.thinking")))
}

fn failure(chat: Chat) -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap_3()
        .px_3()
        .py_2()
        .rounded_md()
        .border_1()
        .border_color(move || theme().destructive)
        .child(
            text(locale::text("ai_chat.failed"))
                .text_sm()
                .flex_1()
                .text_color(move || theme().destructive),
        )
        .child(button_with(
            locale::text("ai_chat.retry"),
            ButtonVariant::Outline,
            ButtonSize::Small,
            move || chat.busy.get().is_some(),
            Some("Retry the reply"),
            move || chat.regenerate(),
        ))
}

fn actions(
    chat: Chat,
    message: Memo<Option<Message>>,
    last: Memo<bool>,
    status: impl Fn() -> Status + Copy + 'static,
) -> impl IntoElement {
    view()
        .flex_row()
        .items_center()
        .gap_1()
        .child(when(
            move || status() == Status::Stopped,
            || {
                view()
                    .pr_2()
                    .child(text::muted(locale::text("ai_chat.stopped")))
            },
        ))
        .child(button_with(
            locale::text("ai_chat.copy"),
            ButtonVariant::Ghost,
            ButtonSize::Small,
            false,
            None,
            move || {
                let text = message.with(|m| m.as_ref().map(|m| m.text.clone()).unwrap_or_default());
                drop(set_clipboard(text));
                crate::ui::toast::notify(locale::text("ai_chat.reply_copied")());
            },
        ))
        .child(when(
            move || last.get(),
            move || {
                button_with(
                    locale::text("ai_chat.regenerate"),
                    ButtonVariant::Ghost,
                    ButtonSize::Small,
                    move || chat.busy.get().is_some(),
                    None,
                    move || chat.regenerate(),
                )
            },
        ))
}

fn meta(label: impl Fn() -> String + 'static) -> impl IntoElement {
    text(label)
        .text_xs()
        .tabular_nums()
        .text_color(move || theme().muted_foreground)
}
