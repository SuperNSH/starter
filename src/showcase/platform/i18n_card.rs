use nsh_base::{button, theme};
use nsh_core::prelude::*;

use rust_i18n::t;

use super::widgets::{hint, localized, panel, rule};
use crate::store::locale::{self, CHOICES};

fn language_button(code: &'static str, name: &'static str) -> AnyElement {
    button()
        .min_h(px(44.0))
        .px_4()
        .flex_row()
        .items_center()
        .justify_center()
        .rounded(move || theme().radius)
        .bg(move || theme().secondary)
        .selected_style(|s| s.bg(move || theme().primary))
        .selected(move || locale::app_locale() == code)
        .on_press(move || locale::set_app_locale(code))
        .child(text(name).text_sm().text_color(move || {
            if locale::app_locale() == code {
                theme().primary_foreground
            } else {
                theme().secondary_foreground
            }
        }))
        .into_element()
}

fn direction_item(key: &'static str) -> AnyElement {
    text(localized(key))
        .text_sm()
        .px_3()
        .py_1()
        .rounded(move || theme().radius)
        .bg(move || theme().muted)
        .into_element()
}

fn direction_row(direction: LayoutDirection, label: &'static str) -> AnyElement {
    view()
        .gap_1()
        .child(
            text(localized(label))
                .text_size(px(12.0))
                .text_color(move || theme().muted_foreground),
        )
        .child(
            view()
                .flex_row()
                .gap_2()
                .direction(direction)
                .child(direction_item("platform.rtl.first"))
                .child(direction_item("platform.rtl.second"))
                .child(direction_item("platform.rtl.third")),
        )
        .into_element()
}

#[component]
fn LanguageCard() -> impl IntoElement {
    panel(
        "platform.i18n.title",
        [
            hint("platform.i18n.hint"),
            view()
                .flex_row()
                .gap_2()
                .children(CHOICES.map(|(code, name)| language_button(code, name)))
                .into_element(),
            text(move || {
                let code = locale::app_locale();
                let code = if code.is_empty() { "en" } else { code.as_str() };
                format!("{}: {}", t!("platform.i18n.current"), code)
            })
            .text_sm()
            .tabular_nums()
            .test_id("platform-locale-code")
            .into_element(),
            rule(),
            direction_row(LayoutDirection::Ltr, "platform.rtl.ltr"),
            direction_row(LayoutDirection::Rtl, "platform.rtl.rtl"),
        ],
    )
}

pub(crate) fn card() -> AnyElement {
    view().child(language_card()).into_element()
}
