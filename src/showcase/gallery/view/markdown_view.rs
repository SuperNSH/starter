//! The gallery's Markdown section: an editable source and its preview,
//! drawn by the small renderer below from `super::super::markdown`'s
//! blocks, with links that open through the platform.

use super::super::markdown::{Block, Inline, parse};
use super::*;

pub(super) const SAMPLE: &str = "# Release notes\n\n\
Version **2.4** brings *faster* lists and a new `virtual_list` cache. \
Read the [NSH docs](https://nsh.dev) for details.\n\n\
## Highlights\n\n\
- Recycled rows keep their state by id\n\
- Native layout, no JS per frame\n\
- Works on phones and desktops\n\n\
1. Update the crate\n\
2. Run the tests\n\n\
> Measure before you cache.\n\n\
```rust\nlet rows = virtual_list(count, row);\n```\n\n\
| Platform | Status |\n\
|---|---|\n\
| iOS | Shipped |\n\
| Android | Beta |\n\n\
---\n\n\
Thanks to everyone who filed issues.";

/// A paragraph of runs: one text whose children are spans.
fn runs(inlines: Vec<Inline>, size: fn(Text) -> Text, weight: FontWeight) -> Text {
    size(text(""))
        .font_weight(weight)
        .text_color(move || theme().foreground)
        .children(inlines.into_iter().map(|inline| {
            match inline {
                Inline::Text(t) => text(t).into_element(),
                Inline::Strong(t) => text(t).font_weight(FontWeight::BOLD).into_element(),
                Inline::Em(t) => text(t).italic().into_element(),
                Inline::Code(t) => text(t)
                    .font_family(text::mono_family)
                    .bg(move || theme().muted)
                    .into_element(),
                Inline::Link { text: label, url } => text(label)
                    .text_color(move || theme().primary)
                    .underline()
                    .role(AccessibilityRole::Link)
                    .on_press(move || {
                        drop(open_url(url.clone()));
                    })
                    .into_element(),
            }
        }))
}

fn body(inlines: Vec<Inline>) -> impl IntoElement {
    runs(inlines, Text::text_sm, FontWeight::NORMAL)
}

pub(super) fn block(b: Block) -> AnyElement {
    match b {
        Block::Heading(level, inlines) => {
            let size: fn(Text) -> Text = match level {
                1 => Text::text_xl,
                2 => Text::text_lg,
                _ => Text::text_base,
            };
            runs(inlines, size, FontWeight::SEMIBOLD).into_element()
        }
        Block::Paragraph(inlines) => body(inlines).into_element(),
        Block::List { ordered, items } => view()
            .gap_1()
            .children(items.into_iter().enumerate().map(move |(at, item)| {
                let mark = if ordered {
                    format!("{}.", at + 1)
                } else {
                    "•".to_owned()
                };
                view()
                    .flex_row()
                    .gap_2()
                    .child(view().w(px(18.0)).child(text::muted(mark)))
                    .child(view().flex_1().child(body(item)))
            }))
            .into_element(),
        Block::Quote(inlines) => view()
            .border_l(px(3.0))
            .border_color(move || theme().border)
            .pl_3()
            .child(runs(inlines, Text::text_sm, FontWeight::NORMAL).italic())
            .into_element(),
        Block::Code { lang, body: code } => view()
            .gap_1()
            .p_3()
            .rounded(move || theme().radius)
            .bg(move || theme().muted)
            .children((!lang.is_empty()).then(|| text::muted(lang)))
            .child(
                text(code)
                    .text_xs()
                    .font_family(text::mono_family)
                    .text_color(move || theme().foreground),
            )
            .into_element(),
        Block::Table { header, rows } => {
            let row = |cells: Vec<Vec<Inline>>, head: bool| {
                view()
                    .flex_row()
                    .border_b_1()
                    .border_color(move || theme().border)
                    .children(cells.into_iter().map(move |cell| {
                        let weight = if head {
                            FontWeight::SEMIBOLD
                        } else {
                            FontWeight::NORMAL
                        };
                        view()
                            .flex_1()
                            .px_2()
                            .py_1p5()
                            .child(runs(cell, Text::text_sm, weight))
                    }))
            };
            view()
                .rounded(move || theme().radius)
                .border_1()
                .border_color(move || theme().border)
                .overflow_hidden()
                .child(row(header, true).bg(move || theme().muted))
                .children(rows.into_iter().map(move |r| row(r, false)))
                .into_element()
        }
        Block::Rule => layout::divider().into_element(),
    }
}

pub(super) fn markdown_section() -> impl IntoElement {
    let source = signal(SAMPLE.to_owned());
    layout::section(
        heading("Markdown"),
        view()
            .flex_row()
            .flex_wrap()
            .gap_4()
            .child(
                view()
                    .flex_1()
                    .min_w(px(280.0))
                    .gap_2()
                    .child(text::label(locale::text("gallery.markdown.source")))
                    .child(
                        field::multiline_field(source, "Markdown")
                            .test_id("markdown-source")
                            .h(px(360.0))
                            .text_xs(),
                    ),
            )
            .child(
                layout::card()
                    .flex_1()
                    .min_w(px(280.0))
                    .test_id("markdown-preview")
                    .child(dynamic(move || {
                        source
                            .with(|s| parse(s))
                            .into_iter()
                            .map(block)
                            .collect::<Vec<_>>()
                    })),
            ),
    )
}
