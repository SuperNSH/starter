use nsh_base::{button, input, theme};
use nsh_core::prelude::*;

use rust_i18n::t;

use crate::store::locale;

pub(crate) fn localized(key: &'static str) -> impl Fn() -> String {
    move || {
        locale::app_locale();
        t!(key).to_string()
    }
}

pub(crate) fn rule() -> AnyElement {
    view().h(px(1.0)).bg(move || theme().border).into_element()
}

pub(crate) fn panel(
    title: &'static str,
    content: impl IntoIterator<Item = AnyElement>,
) -> AnyElement {
    view()
        .gap_2()
        .p_4()
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().card)
        .text_color(move || theme().card_foreground)
        .child(
            text(localized(title))
                .text_size(px(15.0))
                .font_weight(FontWeight::MEDIUM)
                .role(AccessibilityRole::Header),
        )
        .children(content)
        .into_element()
}

pub(crate) fn info_row(label: &'static str, value: impl Fn() -> String + 'static) -> AnyElement {
    view()
        .flex_row()
        .justify_between()
        .gap_3()
        .min_w(px(0.0))
        .child(
            text(localized(label))
                .flex_1()
                .text_sm()
                .text_color(move || theme().muted_foreground),
        )
        .child(text(value).text_sm().tabular_nums().text_right())
        .into_element()
}

pub(crate) fn hint(key: &'static str) -> AnyElement {
    text(localized(key))
        .text_size(px(12.0))
        .text_color(move || theme().muted_foreground)
        .into_element()
}

pub(crate) fn action_button(
    id: &'static str,
    label: impl Fn() -> String + 'static,
    on_press: impl Fn() + 'static,
) -> impl IntoElement {
    button()
        .min_h(px(44.0))
        .px_4()
        .flex_row()
        .items_center()
        .justify_center()
        .self_start()
        .rounded(move || theme().radius)
        .bg(move || theme().primary)
        .hover(|s| s.opacity(0.9))
        .active(|s| s.opacity(0.85))
        .on_press(on_press)
        .child(
            text(label)
                .test_id(id)
                .text_sm()
                .font_weight(FontWeight::MEDIUM)
                .text_color(move || theme().primary_foreground),
        )
}

pub(crate) fn quiet_button(
    id: &'static str,
    label: impl Fn() -> String + 'static,
    on_press: impl Fn() + 'static,
) -> impl IntoElement {
    button()
        .min_h(px(44.0))
        .px_4()
        .flex_row()
        .items_center()
        .justify_center()
        .self_start()
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().input)
        .bg(move || theme().background)
        .hover(|s| s.bg(move || theme().accent))
        .active(|s| s.opacity(0.85))
        .on_press(on_press)
        .child(
            text(label)
                .test_id(id)
                .text_sm()
                .font_weight(FontWeight::MEDIUM)
                .text_color(move || theme().foreground),
        )
}

pub(crate) fn field(
    id: &'static str,
    placeholder: &'static str,
    value: Signal<String>,
) -> impl IntoElement {
    input()
        .test_id(id)
        .label(localized(placeholder))
        .value(move || value.get())
        .on_change(move |text: &str| value.set(text.to_owned()))
        .h(px(40.0))
        .px_3()
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().input)
        .bg(move || theme().background)
        .text_color(move || theme().foreground)
        .placeholder(localized(placeholder))
        .placeholder_color(move || color(theme().muted_foreground))
}
