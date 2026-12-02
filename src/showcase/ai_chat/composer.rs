//! The composer: a multi-line draft (Return sends, Shift+Return breaks
//! the line), Send or Stop, and the model picker.

use nsh_base::{input, theme};
use nsh_core::prelude::*;

use super::model::MODELS;
use super::state::Chat;
use crate::store::locale;
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    select::{choice, select_field},
    text,
};

/// The composer under the messages.
pub fn composer(chat: Chat) -> impl IntoElement {
    let streaming = move || chat.busy.get().is_some();
    let empty = move || chat.draft.with(|d| d.trim().is_empty());
    view()
        .gap_2()
        .px_4()
        .pt_3()
        .pb_4()
        .border_t_1()
        .border_color(move || theme().border)
        .child(
            input()
                .test_id("ai_chat-draft")
                .label("Message")
                .multiline(true)
                .submit_behavior(SubmitBehavior::Submit)
                .value(move || chat.draft.get())
                .on_change(move |text: &str| chat.draft.set(text.to_owned()))
                .on_submit(move |_: &str| chat.send())
                .placeholder(locale::text("ai_chat.placeholder"))
                .placeholder_color(move || color(theme().muted_foreground))
                .caret_color(move || color(theme().foreground))
                .min_h(px(48.0))
                .max_h(px(160.0))
                .px_3()
                .py_2()
                .text_sm()
                .text_color(move || theme().foreground)
                .rounded(move || theme().radius)
                .border_1()
                .border_color(move || theme().input)
                .bg(move || theme().background)
                .focus(|s| {
                    s.border_color(move || theme().ring)
                        .outline(px(2.0))
                        .outline_offset(px(2.0))
                        .outline_color(move || theme().ring)
                }),
        )
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_2()
                .child(view().w(px(180.0)).child(select_field(
                    "Model",
                    MODELS.iter().map(|m| choice(m.id, m.title)).collect(),
                    chat.model,
                    locale::text("ai_chat.model")(),
                )))
                .child(view().flex_1().child(when(is_desktop, || {
                    text::muted(locale::text("ai_chat.send_hint"))
                })))
                .child(
                    when(streaming, move || {
                        button_with(
                            locale::text("ai_chat.stop"),
                            ButtonVariant::Outline,
                            ButtonSize::Medium,
                            false,
                            Some("Stop the reply"),
                            move || chat.stop(),
                        )
                    })
                    .otherwise(move || {
                        button_with(
                            locale::text("ai_chat.send"),
                            ButtonVariant::Primary,
                            ButtonSize::Medium,
                            empty,
                            None,
                            move || chat.send(),
                        )
                    }),
                ),
        )
}
