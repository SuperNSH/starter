//! The editor's small controls: a named slider row, a quiet action button
//! and a color swatch, composed from the ui library and `nsh_base`.

use nsh_base::{button as base_button, theme};
use nsh_core::{element::IntoProp, prelude::*};

use crate::store::locale;
use crate::ui;

/// The string under `key` in the language now, for text the editor keeps
/// as data (history steps, the status line).
pub(crate) fn tr(key: &str) -> String {
    rust_i18n::t!(key).to_string()
}

/// A tool's name in the language now (its key follows its English name).
pub(crate) fn tool_label(tool: super::state::Tool) -> String {
    tr(&format!("image_editor.tool.{}", tool.name().to_lowercase()))
}

/// A switch row whose label translates; screen readers hear `name`.
pub(crate) fn switch(name: &'static str, key: &'static str, on: Signal<bool>) -> impl IntoElement {
    ui::controls::switch_row_with(locale::text(key), on, move |next| on.set(next), name)
}

/// A small outline action; the label is reactive so toggles can name
/// their state.
pub(crate) fn action(
    label: impl IntoReactive<SharedString>,
    disabled: impl IntoReactive<bool>,
    on_press: impl Fn() + 'static,
) -> impl IntoElement {
    ui::button::button_with(
        label,
        ui::button::ButtonVariant::Outline,
        ui::button::ButtonSize::Small,
        disabled,
        None,
        on_press,
    )
}

/// A row: the name, the value as text, and a slider screen readers hear
/// by its name (whole steps from `min` to `max`).
pub(crate) fn slider_row(
    name: &'static str,
    key: &'static str,
    value: Signal<f64>,
    min: f64,
    max: f64,
) -> impl IntoElement {
    view()
        .gap_1()
        .child(
            view()
                .flex_row()
                .justify_between()
                .child(ui::text::label(locale::text(key)))
                .child(ui::text::muted(move || {
                    format!("{} {}", locale::text(key)(), value.get())
                })),
        )
        .child(ui::controls::slider_named(name, value, min, max))
}

/// A round color swatch, 44 points for touch; the selected one is ringed.
pub(crate) fn swatch<M>(
    name: &'static str,
    selected: impl IntoProp<bool, M>,
    fill: impl Fn() -> Hsla + 'static,
    on_press: impl Fn() + 'static,
) -> impl IntoElement {
    base_button()
        .selected(selected)
        .on_press(move |_: &()| on_press())
        .accessibility_label(name)
        .size(px(if is_desktop() { 30.0 } else { 44.0 }))
        .rounded_full()
        .items_center()
        .justify_center()
        .border_1()
        .border_color(move || theme().border)
        .selected_style(|s| s.border_2().border_color(move || theme().ring))
        .focus(|s| {
            s.outline(px(2.0))
                .outline_offset(px(2.0))
                .outline_color(move || theme().ring)
        })
        .active(|s| s.opacity(0.7))
        .child(
            view()
                .size(px(18.0))
                .rounded_full()
                .border_1()
                .border_color(move || theme().border)
                .bg(fill),
        )
}

/// A card with a title: one panel of the editor.
pub(crate) fn panel(
    title: impl IntoReactive<SharedString>,
    body: impl IntoElement,
) -> impl IntoElement {
    ui::layout::card()
        .child(ui::text::section_title(title))
        .child(body)
}
