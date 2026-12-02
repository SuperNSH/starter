//! The diagnostics page: one card per part of the app, each with the
//! actions that prove it works.

mod cards;
mod health;
mod reports;

use nsh_base::theme;
use nsh_core::element::{AccessibilityRole, SharedString};
use nsh_core::prelude::*;

use crate::store::locale;
use crate::ui::button::{ButtonElement, ButtonSize, ButtonVariant, button_with};

/// The page's body without its `nav_page`, for a stack that frames its
/// pages itself (the shell): a page nested in a page draws nothing.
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

/// One titled section of the page, its title the translation under `key`.
fn section(key: &'static str) -> impl IntoElement {
    text(locale::text(key))
        .role(AccessibilityRole::Header)
        .text_xs()
        .font_weight(FontWeight::SEMIBOLD)
        .letter_spacing(px(0.6))
        .text_color(move || theme().muted_foreground)
}

/// The card a section's rows sit in (`ui`'s surface).
fn card(children: impl IntoIterator<Item = impl IntoElement>) -> impl IntoElement {
    crate::ui::layout::card().children(children)
}

/// A label-on-the-left, value-on-the-right row; the label is the
/// translation under `key`.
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

/// A row of action buttons that wraps on a narrow screen.
fn actions(buttons: impl IntoIterator<Item = ButtonElement>) -> impl IntoElement {
    view().flex_row().flex_wrap().gap_2().children(buttons)
}

/// The page's quiet action button (`ui`'s outline, small): `name` pins the
/// accessible name, English in every language, so tests can tell "Cancel"
/// from "Cancel all"; the label shows the translation under `key`.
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

/// The translation under `key`, looked up now: for a value built inside a
/// binding, which runs again when the language changes.
fn tr(key: &'static str) -> String {
    locale::text(key)()
}
