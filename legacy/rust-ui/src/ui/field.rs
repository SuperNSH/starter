use nsh_base::{input, theme};
use nsh_core::prelude::*;

pub fn field(
    label: impl IntoReactive<SharedString>,
    control: impl IntoElement,
) -> impl IntoElement {
    view()
        .flex_col()
        .gap_1p5()
        .child(crate::ui::text::label(label))
        .child(control)
}

fn frame(input: Input) -> Input {
    framed(input, 0.0)
}

fn framed(input: Input, floor: f32) -> Input {
    let touch = !is_desktop();
    input
        .min_h(move || px(floor.max(if touch { 44.0 } else { 36.0 })))
        .px_3()
        .py_2()
        .text_sm()
        .text_color(move || theme().foreground)
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().input)
        .bg(move || theme().background)
        .transition_colors()
        .focus(|s| {
            s.border_color(move || theme().ring)
                .outline(px(2.0))
                .outline_offset(px(2.0))
                .outline_color(move || theme().ring)
        })
        .placeholder_color(move || color(theme().muted_foreground))
        .caret_color(move || color(theme().foreground))
}

pub fn text_field(value: Signal<String>, placeholder: impl Into<String>) -> Input {
    frame(
        input()
            .value(move || value.get())
            .on_change(move |text: &str| value.set(text.to_owned()))
            .placeholder(placeholder.into()),
    )
}

pub fn password_field(value: Signal<String>, placeholder: impl Into<String>) -> Input {
    frame(
        input()
            .value(move || value.get())
            .on_change(move |text: &str| value.set(text.to_owned()))
            .placeholder(placeholder.into())
            .masked(true)
            .auto_capitalize(AutoCapitalize::None)
            .auto_correct(false),
    )
}

pub fn multiline_field(value: Signal<String>, placeholder: impl Into<String>) -> Input {
    framed(
        input()
            .value(move || value.get())
            .on_change(move |text: &str| value.set(text.to_owned()))
            .placeholder(placeholder.into())
            .multiline(true)
            .auto_capitalize(AutoCapitalize::Sentences),
        MULTILINE_FLOOR,
    )
}

const MULTILINE_FLOOR: f32 = 96.0;

pub fn numeric_field(value: Signal<String>, placeholder: impl Into<String>) -> Input {
    frame(
        input()
            .value(move || value.get())
            .on_change(move |text: &str| value.set(text.to_owned()))
            .placeholder(placeholder.into())
            .keyboard_type(KeyboardType::Number),
    )
}

pub fn text_field_frame(placeholder: impl Into<String>) -> Input {
    frame(input().placeholder(placeholder.into()))
}

pub fn password_field_frame(placeholder: impl Into<String>) -> Input {
    frame(
        input()
            .placeholder(placeholder.into())
            .masked(true)
            .auto_capitalize(AutoCapitalize::None)
            .auto_correct(false),
    )
}

pub fn multiline_field_frame(placeholder: impl Into<String>) -> Input {
    framed(
        input()
            .placeholder(placeholder.into())
            .multiline(true)
            .auto_capitalize(AutoCapitalize::Sentences),
        MULTILINE_FLOOR,
    )
}
