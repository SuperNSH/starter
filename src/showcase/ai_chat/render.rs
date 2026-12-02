//! Draws parsed markdown ([`super::markdown`]) with the app's type scale:
//! headings, paragraphs of styled spans, lists, and code in a mono card.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::markdown::{Block, Span};
use crate::store::locale;
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    text::mono_family,
};

/// The blocks of a reply, stacked.
pub fn blocks(blocks: Vec<Block>) -> impl IntoElement {
    view().gap_2().children(blocks.into_iter().map(block))
}

fn block(block: Block) -> AnyElement {
    match block {
        Block::Heading { level, spans } => {
            let line = line(spans).font_weight(FontWeight::SEMIBOLD).pt_1();
            match level {
                1 => line.text_lg().into_element(),
                2 => line.text_base().into_element(),
                _ => line.text_sm().into_element(),
            }
        }
        Block::Paragraph(spans) => line(spans).text_sm().into_element(),
        Block::Bullets(items) => list(items.into_iter().map(|item| ("•".to_owned(), item))),
        Block::Numbered { start, items } => list(
            items
                .into_iter()
                .enumerate()
                .map(|(i, item)| (format!("{}.", start as usize + i), item)),
        ),
        Block::Code { lang, code, .. } => code_card(lang, code).into_element(),
    }
}

/// A line of styled spans; its size is the caller's.
fn line(spans: Vec<Span>) -> Text {
    text("")
        .text_color(move || theme().foreground)
        .children(spans.into_iter().map(span))
}

fn span(span: Span) -> Text {
    let mut out = text(span.text);
    if span.style.bold {
        out = out.font_weight(FontWeight::SEMIBOLD);
    }
    if span.style.italic {
        out = out.italic();
    }
    if span.style.code {
        out = out
            .font_family(mono_family)
            .bg(move || theme().muted)
            .text_color(move || theme().foreground);
    }
    out
}

fn list(items: impl Iterator<Item = (String, Vec<Span>)>) -> AnyElement {
    view()
        .gap_1()
        .children(items.map(|(mark, spans)| {
            view()
                .flex_row()
                .gap_2()
                .child(
                    text(mark)
                        .text_sm()
                        .tabular_nums()
                        .min_w(px(16.0))
                        .text_color(move || theme().muted_foreground),
                )
                .child(line(spans).text_sm().flex_1())
        }))
        .into_element()
}

/// A fenced block: the language and a Copy over the code, in a mono card
/// that scrolls sideways rather than wrapping.
fn code_card(lang: String, code: String) -> impl IntoElement {
    let copied = code.clone();
    let label = if lang.is_empty() {
        locale::text("ai_chat.code")()
    } else {
        lang
    };
    view()
        .test_id("ai_chat-code-block")
        .rounded_md()
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().muted)
        .child(
            view()
                .flex_row()
                .items_center()
                .justify_between()
                .pl_3()
                .pr_1()
                .py_0p5()
                .border_b_1()
                .border_color(move || theme().border)
                .child(
                    text(label)
                        .text_xs()
                        .font_family(mono_family)
                        .text_color(move || theme().muted_foreground),
                )
                .child(button_with(
                    locale::text("ai_chat.copy_code"),
                    ButtonVariant::Ghost,
                    ButtonSize::Small,
                    false,
                    None,
                    move || {
                        drop(set_clipboard(copied.clone()));
                        crate::ui::toast::notify(locale::text("ai_chat.code_copied")());
                    },
                )),
        )
        .child(
            scroll().horizontal().child(
                text(code)
                    .p_3()
                    .text_xs()
                    .font_family(mono_family)
                    .text_color(move || theme().foreground),
            ),
        )
}
