//! Pieces the audio views share: the panel, readouts, the slider, a small
//! button, and the colors a canvas paints with.

use nsh_base::{SliderValue, slider, theme};
use nsh_core::prelude::*;

use crate::store::locale;
use crate::ui;

/// The theme's colors for the appearance now; read inside a canvas
/// binding so a change of appearance repaints.
#[derive(Clone, Copy)]
pub struct Colors {
    pub foreground: Hsla,
    pub muted: Hsla,
    pub border: Hsla,
    pub primary: Hsla,
    pub accent: Hsla,
    pub success: Hsla,
    pub warning: Hsla,
    pub danger: Hsla,
}

impl Colors {
    pub fn now() -> Self {
        let t = theme();
        Self {
            foreground: color(t.foreground),
            muted: color(t.muted_foreground),
            border: color(t.border),
            primary: color(t.primary),
            accent: color(t.chart_2),
            success: color(ui::tokens::success()),
            warning: color(ui::tokens::warning()),
            danger: color(t.destructive),
        }
    }
}

/// A titled section: the ui section header, a line of what it is, and a
/// card around the body. `title` and `subtitle` are translation keys.
pub fn panel(
    title: &'static str,
    subtitle: &'static str,
    body: impl IntoElement,
) -> impl IntoElement {
    ui::layout::section(
        locale::text(title),
        view()
            .flex_col()
            .gap_2()
            .child(ui::text::muted(locale::text(subtitle)))
            .child(
                view()
                    .flex_col()
                    .gap_3()
                    .p(px(14.0))
                    .rounded(move || theme().radius)
                    .border_1()
                    .border_color(move || theme().border)
                    .bg(move || theme().card)
                    .child(body),
            ),
    )
}

/// A quiet readout bound to its state; the id rides a wrapper, since the
/// ui text is opaque to `test_id`.
pub fn readout(id: &'static str, content: impl IntoReactive<SharedString>) -> impl IntoElement {
    view().test_id(id).child(
        text(content.into_reactive())
            .text_sm()
            .tabular_nums()
            .text_color(move || theme().muted_foreground),
    )
}

/// A tab bar over the translations under `keys`, rebuilt in a new language
/// (`ui::tabs::tab_bar` takes fixed labels).
pub fn tab_bar(
    selected: impl Fn() -> usize + Copy + 'static,
    keys: &'static [&'static str],
    on_select: impl Fn(usize) + Copy + 'static,
) -> impl IntoElement {
    dynamic(move || {
        ui::tabs::tab_bar(selected, locale::static_labels(keys), on_select).into_element()
    })
}

/// A small outline button.
pub fn small_button(
    label: impl IntoReactive<SharedString>,
    name: &'static str,
    disabled: impl IntoReactive<bool>,
    on_press: impl Fn() + 'static,
) -> impl IntoElement {
    ui::button::button_with(
        label,
        ui::button::ButtonVariant::Outline,
        ui::button::ButtonSize::Small,
        disabled,
        Some(name),
        on_press,
    )
}

/// The app's slider look over a value read and written through closures;
/// `step` 0 takes any value.
pub fn value_slider(
    name: &'static str,
    range: (f64, f64),
    step: f64,
    value: impl Fn() -> f64 + 'static,
    max: impl Fn() -> f64 + 'static,
    on_change: impl Fn(f64) + 'static,
) -> impl IntoElement {
    slider()
        .value(move || Some(SliderValue::Single(value())))
        .on_change(move |next: &SliderValue| on_change(next.start()))
        .min(range.0)
        .max(move || max().max(range.0))
        .step(step)
        .accessibility_label(name)
        .flex_1()
        .min_w(px(100.0))
        .rounded_full()
        .focus(|s| {
            s.outline(px(2.0))
                .outline_offset(px(2.0))
                .outline_color(move || theme().ring)
        })
        .track_style(|s| s.h(px(24.0)).justify_center())
        .indicator_style(|s| s.h(px(4.0)).rounded_full().bg(move || theme().muted))
        .range_style(|s| s.rounded_full().bg(move || theme().primary))
        .thumb_style(|s| {
            s.size(px(16.0))
                .rounded_full()
                .bg(move || theme().background)
                .border_2()
                .border_color(move || theme().primary)
                .shadow_sm()
        })
}

/// A labelled row: a fixed-width caption (a translation key), then the
/// control.
pub fn field_row(label: &'static str, control: impl IntoElement) -> impl IntoElement {
    view()
        .flex_row()
        .items_center()
        .gap_3()
        .child(
            view()
                .w(px(88.0))
                .child(ui::text::label(locale::text(label))),
        )
        .child(
            view()
                .flex_1()
                .flex_row()
                .items_center()
                .gap_2()
                .child(control),
        )
}
