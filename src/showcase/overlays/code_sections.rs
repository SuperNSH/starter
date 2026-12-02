//! The desktop text surfaces: an `Editor` with syntax highlighting over a
//! small sample, a `DiffView` over two versions of it, and a `TextView`
//! rendering long styled text.

use super::{ButtonVariant, Said, caption, overlay_button, said_line, status_line};
use crate::store::locale;
use nsh_base::text_view::PartStyle;
use nsh_base::{
    DiffLayout, DiffStats, TextViewClasses, TextViewStyles, diff_view, editor, text_view, theme,
};
use nsh_core::{
    element::{Style, StyleRefinement},
    prelude::*,
};
// nsh_core's prelude has a `t!` of its own; the page translates with rust-i18n.
use rust_i18n::t;

/// The sample the editor starts from.
const SAMPLE: &str = r#"// The pipeline's retry policy.
pub fn retries(plan: &Plan) -> usize {
    match plan.kind {
        Kind::Interactive => 0,
        Kind::Nightly => 3,
    }
}"#;

/// The same sample, edited: a guard clause and a new arm.
const SAMPLE_EDITED: &str = r#"// The pipeline's retry policy.
pub fn retries(plan: &Plan) -> usize {
    if plan.disabled {
        return 0;
    }
    match plan.kind {
        Kind::Interactive => 1,
        Kind::Nightly => 3,
    }
}"#;

/// A part's inline style, made the way a style prop's closure is.
fn part_style(f: impl FnOnce(StyleRefinement) -> StyleRefinement) -> PartStyle {
    PartStyle(Style::from(f(StyleRefinement::default())))
}

/// `Editor` with syntax highlighting, line numbers and folding over a
/// small Rust sample; the change count proves edits reach the app.
pub(crate) fn editor_section() -> impl IntoElement {
    let changes = signal(0_u32);
    view()
        .flex_col()
        .gap_3()
        .child(
            editor()
                .language("rust")
                .default_value(SAMPLE)
                .soft_wrap(true)
                .min_rows(6)
                .max_rows(12)
                .accessibility_label("Sample editor")
                .on_change(move |_: &SharedString| {
                    changes.update(|count| *count += 1);
                }),
        )
        .child(status_line(move || {
            Said::with("overlays.editor.edits", changes.get().to_string()).read()
        }))
        .child(caption(locale::text("overlays.editor.note")))
}

/// `DiffView` over two versions of the sample, switchable between the
/// split and unified layouts, with the diff's stats.
pub(crate) fn diff_section() -> impl IntoElement {
    let layout = signal(DiffLayout::Split);
    let stats = signal(None::<(usize, usize, usize)>);
    let set_split = move || layout.set(DiffLayout::Split);
    let set_unified = move || layout.set(DiffLayout::Unified);
    view()
        .flex_col()
        .gap_3()
        .child(
            view()
                .flex_row()
                .gap_2()
                .child(
                    when(
                        move || layout.get() == DiffLayout::Split,
                        move || {
                            overlay_button(
                                locale::text("overlays.diff.split"),
                                ButtonVariant::Primary,
                                set_split,
                            )
                        },
                    )
                    .otherwise(move || {
                        overlay_button(
                            locale::text("overlays.diff.split"),
                            ButtonVariant::Outline,
                            set_split,
                        )
                    }),
                )
                .child(
                    when(
                        move || layout.get() == DiffLayout::Unified,
                        move || {
                            overlay_button(
                                locale::text("overlays.diff.unified"),
                                ButtonVariant::Primary,
                                set_unified,
                            )
                        },
                    )
                    .otherwise(move || {
                        overlay_button(
                            locale::text("overlays.diff.unified"),
                            ButtonVariant::Outline,
                            set_unified,
                        )
                    }),
                ),
        )
        .child(
            diff_view()
                .old_value(SAMPLE)
                .new_value(SAMPLE_EDITED)
                .language("rust")
                .layout(move || layout.get())
                .line_height(px(20.0))
                .h(px(300.0))
                .on_stats_change(move |s: &DiffStats| {
                    stats.set(Some((
                        s.added as usize,
                        s.deleted as usize,
                        s.hunks as usize,
                    )));
                }),
        )
        .child(status_line(move || match stats.get() {
            None => "—".to_owned(),
            Some((added, deleted, hunks)) => {
                locale::app_locale();
                t!(
                    "overlays.diff.stats",
                    added = added,
                    deleted = deleted,
                    hunks = hunks
                )
                .to_string()
            }
        }))
        .child(caption(locale::text("overlays.diff.note")))
}

/// `TextView` over a long styled document, with the app's part classes.
pub(crate) fn text_section() -> impl IntoElement {
    let last_link = signal(Said::of("overlays.text_view.none"));
    view()
        .flex_col()
        .gap_3()
        .child(
            text_view()
                .markdown(LONG_DOCUMENT)
                .selectable(true)
                .classes(TextViewClasses {
                    heading1: Some("text-xl font-bold".into()),
                    heading2: Some("text-lg font-semibold".into()),
                    code: Some("font-mono text-xs".into()),
                    blockquote: Some("border-l-2 pl-3".into()),
                    link: Some("underline".into()),
                    ..Default::default()
                })
                .styles(TextViewStyles {
                    heading1: Some(part_style(|s| s.text_color(move || theme().foreground))),
                    heading2: Some(part_style(|s| s.text_color(move || theme().foreground))),
                    code_block: Some(part_style(|s| {
                        s.border_1()
                            .border_color(move || theme().border)
                            .bg(move || theme().muted.opacity(0.35))
                    })),
                    blockquote: Some(part_style(|s| s.border_color(move || theme().primary))),
                    ..Default::default()
                })
                .on_link_press({
                    move |e: &nsh_base::TextViewLinkPressEvent| {
                        last_link.set(Said::with("overlays.text_view.link", e.url.to_string()));
                    }
                }),
        )
        .child(said_line(last_link))
        .child(caption(locale::text("overlays.text_view.note")))
}

/// The long document the text view renders: sample content, left in English.
const LONG_DOCUMENT: &str = "\
# Style guide

This document exercises the text view: **bold**, *emphasis*, `inline
code`, [a link](https://example.com/style), and a list.

## Writing

1. Name the object.
2. Say the consequence.
3. Offer the way back.

- [x] Ship the dialog
- [ ] Review the diff

> A rule with one decision per line reads faster than a paragraph.

```rust
let theme = Theme::of(tokens);
```

| Surface | Token |
| --- | --- |
| Popup | `popover` |
| Card | `card` |

> [!NOTE]
> Alerts come from GitHub's Markdown, and this one is styled through the
> alert note part.
";
