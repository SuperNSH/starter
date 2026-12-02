//! The ai chat page's layout: the conversation list beside the open
//! conversation on wide screens; on narrow ones the list, then the
//! conversation over it with a back button.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::composer::composer;
use super::markdown::preview;
use super::messages::conversation;
use super::state::{Chat, Conversation, UNTITLED};
use crate::store::locale;
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    dialog::confirm_destructive,
    field::text_field,
    text,
};

/// Below this page width the list and the conversation take turns.
const SIDE_BY_SIDE: f32 = 640.0;

/// The page.
pub fn ai_chat_page() -> impl IntoElement {
    let chat = Chat::new();
    let width = signal(0.0_f32);
    let wide = move || width.get() >= SIDE_BY_SIDE;
    // On narrow screens: whether the list shows instead of the chat.
    let listing = signal(false);
    view()
        .flex_1()
        .bg(move || theme().background)
        .text_color(move || theme().foreground)
        // The composer rides above the software keyboard.
        .pb_keyboard()
        .on_layout(move |frame: &Bounds<Points>| width.set(frame.size.width.0))
        .child(
            when(wide, move || {
                view()
                    .flex_1()
                    .flex_row()
                    .child(
                        view()
                            .w(px(260.0))
                            .border_r_1()
                            .border_color(move || theme().border)
                            .child(conversation_list(chat, move || ())),
                    )
                    .child(chat_pane(chat, None))
            })
            .otherwise(move || {
                view().flex_1().child(
                    when(
                        move || listing.get(),
                        move || conversation_list(chat, move || listing.set(false)),
                    )
                    .otherwise(move || chat_pane(chat, Some(listing))),
                )
            }),
        )
}

/// The conversations, newest first, with New chat over them; `opened`
/// runs after a row opens its conversation.
fn conversation_list(chat: Chat, opened: impl Fn() + Copy + 'static) -> impl IntoElement {
    view()
        .flex_1()
        .test_id("ai_chat-conversations")
        .child(
            view()
                .flex_row()
                .items_center()
                .justify_between()
                .px_3()
                .py_2()
                .child(text::section_title(locale::text("ai_chat.chats")))
                .child(button_with(
                    locale::text("ai_chat.new_chat"),
                    ButtonVariant::Outline,
                    ButtonSize::Small,
                    false,
                    None,
                    move || {
                        chat.new_conversation();
                        opened();
                    },
                )),
        )
        .child(
            scroll()
                .flex_1()
                .child(view().px_2().pb_3().gap_0p5().child(each(
                    chat.conversations,
                    |c: &Conversation| c.id,
                    move |c, _| conversation_row(chat, c, opened),
                ))),
        )
}

fn conversation_row(
    chat: Chat,
    c: ReadSignal<Conversation>,
    opened: impl Fn() + Copy + 'static,
) -> impl IntoElement {
    let id = c.get_untracked().id;
    let selected = move || chat.current.get() == id;
    let preview = move || {
        c.with(|c| {
            c.messages
                .iter()
                .rev()
                .find(|m| !m.text.is_empty())
                .map_or_else(locale::text("ai_chat.no_messages"), |m| preview(&m.text))
        })
    };
    nsh_base::button()
        .on_press(move || {
            chat.open(id);
            opened();
        })
        .selected(selected)
        .accessibility_label(move || Some(c.with(|c| c.title.clone()).into()))
        .w_full()
        .gap_0p5()
        .px_3()
        .py_2()
        .rounded_md()
        .transition_colors()
        .hover(|s| s.bg(move || theme().accent))
        .selected_style(|s| s.bg(move || theme().accent))
        .focus(|s| s.outline(px(2.0)).outline_color(move || theme().ring))
        .child(
            text(move || c.with(|c| shown_title(&c.title)))
                .text_sm()
                .font_weight(FontWeight::MEDIUM)
                .number_of_lines(1)
                .text_color(move || theme().foreground),
        )
        .child(
            text(preview)
                .text_xs()
                .number_of_lines(1)
                .text_color(move || theme().muted_foreground),
        )
}

/// A conversation's title as shown: the untitled placeholder translates,
/// a title the user gave or one taken from a prompt does not.
fn shown_title(title: &str) -> String {
    if title == UNTITLED {
        locale::text("ai_chat.untitled")()
    } else {
        title.to_owned()
    }
}

/// The open conversation: its header, the messages, the composer.
/// `listing` is the narrow layout's switch back to the list.
fn chat_pane(chat: Chat, listing: Option<Signal<bool>>) -> impl IntoElement {
    view()
        .flex_1()
        .child(header(chat, listing))
        .child(conversation(chat))
        .child(composer(chat))
}

fn header(chat: Chat, listing: Option<Signal<bool>>) -> impl IntoElement {
    let renaming = signal(false);
    let name = signal(String::new());
    let save = move || {
        chat.rename(&name.get_untracked());
        renaming.set(false);
    };
    view()
        .flex_row()
        .items_center()
        .gap_2()
        .px_3()
        .min_h(px(52.0))
        .border_b_1()
        .border_color(move || theme().border)
        .children(listing.map(|listing| {
            button_with(
                locale::text("ai_chat.chats"),
                ButtonVariant::Ghost,
                ButtonSize::Small,
                false,
                Some("Back to chats"),
                move || listing.set(true),
            )
        }))
        .child(
            when(
                move || renaming.get(),
                move || {
                    view()
                        .flex_1()
                        .flex_row()
                        .items_center()
                        .gap_2()
                        .child(
                            text_field(name, locale::text("ai_chat.chat_name")())
                                .test_id("ai_chat-rename")
                                .submit_behavior(SubmitBehavior::Submit)
                                .on_submit(move |_: &str| save())
                                .flex_1(),
                        )
                        .child(button_with(
                            locale::text("ai_chat.save"),
                            ButtonVariant::Primary,
                            ButtonSize::Small,
                            false,
                            Some("Save the name"),
                            save,
                        ))
                        .child(button_with(
                            locale::text("ai_chat.cancel"),
                            ButtonVariant::Ghost,
                            ButtonSize::Small,
                            false,
                            Some("Cancel renaming"),
                            move || renaming.set(false),
                        ))
                },
            )
            .otherwise(move || {
                view()
                    .flex_1()
                    .flex_row()
                    .items_center()
                    .gap_1()
                    .child(
                        text(move || shown_title(&chat.title()))
                            .test_id("ai_chat-title")
                            .flex_1()
                            .text_base()
                            .font_weight(FontWeight::SEMIBOLD)
                            .number_of_lines(1),
                    )
                    .child(button_with(
                        locale::text("ai_chat.rename"),
                        ButtonVariant::Ghost,
                        ButtonSize::Small,
                        false,
                        Some("Rename chat"),
                        move || {
                            name.set(untracked(|| chat.title()));
                            renaming.set(true);
                        },
                    ))
                    .child(button_with(
                        locale::text("ai_chat.delete"),
                        ButtonVariant::Ghost,
                        ButtonSize::Small,
                        false,
                        Some("Delete chat"),
                        move || {
                            confirm_destructive(
                                "Delete this chat?",
                                "Its messages are removed for good.",
                                "Delete",
                                move |yes| {
                                    if yes {
                                        chat.delete_current();
                                    }
                                },
                            )
                        },
                    ))
            }),
        )
}
