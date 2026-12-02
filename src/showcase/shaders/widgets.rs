//! The page's small controls: a quiet action button, a named slider row
//! and a section card, composed from the ui library and `nsh_base`.

use nsh_core::prelude::*;

use crate::store::locale;
use crate::ui;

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

/// A section: its title and what it shows over a card holding the demo.
pub(crate) fn section(
    title: impl IntoReactive<SharedString>,
    about: impl IntoReactive<SharedString>,
    body: impl IntoElement,
) -> impl IntoElement {
    ui::layout::section(
        title,
        view()
            .gap_2()
            .child(ui::text::muted(about))
            .child(ui::layout::card().child(body)),
    )
}

/// A quiet readout line a test can find by its id.
pub(crate) fn readout(
    id: &'static str,
    content: impl IntoReactive<SharedString>,
) -> impl IntoElement {
    view().test_id(id).child(ui::text::muted(content))
}
