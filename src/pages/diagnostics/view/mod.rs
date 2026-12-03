mod cards;
mod health;
mod reports;

use nsh_base::theme;
use nsh_core::element::{AccessibilityRole, SharedString};
use nsh_core::prelude::*;

use crate::store::locale;
use crate::ui::button::{ButtonElement, ButtonSize, ButtonVariant, button_with};

pub fn diagnostics_page() -> impl IntoElement {
    crate::ui::layout::page_scroll(0.0).child(
        crate::ui::layout::page_body()
            .child(crate::ui::text::page_intro(
                locale::text("diagnostics.title"),
                locale::text("diagnostics.summary"),
            ))
            .child(health::actions_card())
            .child(cards::app_card())
            .child(health::paths_card())
            .child(cards::config_card())
            .child(reports::crash_card())
            .child(reports::telemetry_card())
            .child(health::connectivity_card())
            .child(health::platform_card())
            .child(cards::capabilities_card())
            .child(cards::tasks_card())
            .child(cards::events_card())
            .child(cards::log_card()),
    )
}

fn section(key: &'static str) -> impl IntoElement {
    text(locale::text(key))
        .role(AccessibilityRole::Header)
        .text_xs()
        .font_weight(FontWeight::SEMIBOLD)
        .letter_spacing(px(0.6))
        .text_color(move || theme().muted_foreground)
}

fn card(children: impl IntoIterator<Item = impl IntoElement>) -> impl IntoElement {
    crate::ui::layout::card().children(children)
}

fn row(key: &'static str, value: impl Fn() -> SharedString + 'static) -> impl IntoElement {
    view()
        .w_full()
        .flex_row()
        .items_start()
        .gap_3()
        .child(
            text(locale::text(key))
                .w(px(120.0))
                .flex_shrink_0()
                .text_sm()
                .text_color(move || theme().muted_foreground),
        )
        .child(
            text(value)
                .flex_1()
                .text_sm()
                .number_of_lines(3)
                .text_color(move || theme().foreground),
        )
}

fn actions(buttons: impl IntoIterator<Item = ButtonElement>) -> impl IntoElement {
    view().flex_row().flex_wrap().gap_2().children(buttons)
}

fn action(name: &'static str, key: &'static str, on_press: impl Fn() + 'static) -> ButtonElement {
    button_with(
        locale::text(key),
        ButtonVariant::Outline,
        ButtonSize::Small,
        false,
        Some(name),
        on_press,
    )
}

fn tr(key: &'static str) -> String {
    locale::text(key)()
}
