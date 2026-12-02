//! Tab styles and more carousels: underline, pill, outline and segmented
//! tabs sharing one selection, then a vertical carousel and a looping one.

use nsh_base::{tab, tabs};
use nsh_core::geometry::Axis;

use super::*;

const LABELS: [&str; 4] = ["Account", "Profile", "Documents", "Settings"];

#[derive(Clone, Copy, PartialEq)]
enum Style {
    Underline,
    Pill,
    Outline,
    Segmented,
}

fn styled_tabs(style: Style, name: &'static str, selected: Signal<usize>) -> impl IntoElement {
    let row = tabs()
        .accessibility_label(name)
        .flex_row()
        .self_start()
        .gap_1();
    let row = match style {
        Style::Underline => row
            .border_b_1()
            .border_color(move || theme().border)
            .indicator_style(|s| s.bottom(px(-1.0)).h(px(2.0)).bg(move || theme().primary)),
        Style::Pill => row.indicator_style(|s| {
            s.top(px(0.0))
                .bottom(px(0.0))
                .rounded_full()
                .bg(move || theme().primary)
        }),
        Style::Outline => row.indicator_style(|s| {
            s.top(px(0.0))
                .bottom(px(0.0))
                .rounded_md()
                .border_1()
                .border_color(move || theme().border)
                .bg(move || theme().background)
        }),
        Style::Segmented => row
            .p_1()
            .rounded(move || theme().radius)
            .bg(move || theme().muted)
            .indicator_style(|s| {
                s.top(px(4.0))
                    .bottom(px(4.0))
                    .rounded_sm()
                    .bg(move || theme().background)
                    .shadow_sm()
            }),
    };
    row.children(LABELS.iter().enumerate().map(move |(at, label)| {
        let on = move || selected.get() == at;
        tab()
            .selected(on)
            .on_press(move |_: &()| selected.set(at))
            .accessibility_label(format!("{label} ({name})"))
            .px_3()
            .py_1p5()
            .focus(|s| {
                s.outline(px(2.0))
                    .outline_offset(px(1.0))
                    .outline_color(move || theme().ring)
            })
            .child(
                text(*label)
                    .text_sm()
                    .font_weight(FontWeight::MEDIUM)
                    .text_color(move || match (on(), style) {
                        (true, Style::Pill) => theme().primary_foreground,
                        (true, _) => theme().foreground,
                        (false, _) => theme().muted_foreground,
                    }),
            )
    }))
}

/// The vertical carousel's height, and its slides': its content is what
/// the 36 pt control row and the 8 pt gap leave, one slide per view.
const TALL: f32 = 200.0;
const SLIDE: f32 = TALL - 44.0;

/// A slide filling the viewport along its carousel's axis: `SLIDE` tall,
/// or as wide as the carousel was laid out (`wide`).
fn slide(label: String, wide: Option<Signal<f32>>) -> impl IntoElement {
    let frame = view().flex_1();
    let frame = match wide {
        None => frame.min_h(px(SLIDE)),
        Some(wide) => frame.w(move || px(wide.get())).h(px(120.0)),
    };
    frame
        .items_center()
        .justify_center()
        .child(text::section_title(label))
}

pub(super) fn tab_styles_section() -> impl IntoElement {
    let selected = signal(0_usize);
    let vertical = signal(0_u32);
    let looped = signal(0_u32);
    let wide = signal(320.0_f32);
    let scroll_row = |content: AnyElement| scroll().horizontal().child(content);
    layout::section(
        "Tab styles and carousels",
        view()
            .flex_col()
            .gap_4()
            .child(text::label("Underline"))
            .child(scroll_row(
                styled_tabs(Style::Underline, "underline", selected).into_element(),
            ))
            .child(text::label("Pill"))
            .child(scroll_row(
                styled_tabs(Style::Pill, "pill", selected).into_element(),
            ))
            .child(text::label("Outline"))
            .child(scroll_row(
                styled_tabs(Style::Outline, "outline", selected).into_element(),
            ))
            .child(text::label("Segmented"))
            .child(scroll_row(
                styled_tabs(Style::Segmented, "segmented", selected).into_element(),
            ))
            .child(text::muted(move || {
                format!("Tab: {}", LABELS[selected.get()])
            }))
            .child(text::label("Vertical carousel"))
            .child(
                carousel::carousel_of(
                    "Vertical slides",
                    (1..=4).map(|n| slide(format!("Slide {n}"), None)).collect(),
                    vertical,
                )
                .axis(Axis::Vertical)
                .test_id("carousel-vertical")
                .h(px(TALL)),
            )
            .child(text::muted(move || {
                format!("Vertical slide {}", vertical.get() + 1)
            }))
            .child(text::label("Looping carousel"))
            .child(
                view()
                    .on_layout(move |at: &nsh_core::Bounds<nsh_core::Points>| {
                        wide.set(at.size.width.0)
                    })
                    .child(
                        carousel::carousel_of(
                            "Looping slides",
                            ["Mountains", "Coast", "Desert"]
                                .map(|name| slide(name.to_owned(), Some(wide)))
                                .into_iter()
                                .collect(),
                            looped,
                        )
                        .looping(true)
                        .test_id("carousel-looping")
                        .h(px(180.0)),
                    ),
            )
            .child(text::muted(move || {
                format!(
                    "Looping slide {}: {}",
                    looped.get() + 1,
                    ["Mountains", "Coast", "Desert"][looped.get() as usize % 3]
                )
            })),
    )
}
