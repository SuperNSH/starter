//! A render error: the whole page sits under one boundary, so a panic in
//! any of its bindings swaps the page for a render-error state that says
//! what failed and reloads the page; the error log outlives it.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::log::Log;
use crate::store::locale;
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    layout, text,
};

/// The section: its trigger, and the line whose binding panics once
/// `broken` is set.
pub fn render_trigger(broken: Signal<bool>) -> impl IntoElement {
    view()
        .gap_3()
        .child(text::muted(move || {
            assert!(
                !broken.get(),
                "the page's layout read a section that does not exist"
            );
            locale::text("errors.render.ok")()
        }))
        .child(view().flex_row().child(button_with(
            locale::text("errors.render.break"),
            ButtonVariant::Danger,
            ButtonSize::Medium,
            false,
            None,
            move || broken.set(true),
        )))
}

/// `page` under the boundary; `broken` is cleared when the page reloads.
pub fn guarded(
    log: Log,
    broken: Signal<bool>,
    page: impl Fn() -> AnyElement + 'static,
) -> impl IntoElement {
    catch_error(page, move |error, reset| {
        log.record("render", error.message.clone(), "Render error page");
        error_page(error.to_string(), move || {
            broken.set(false);
            reset.reset();
        })
    })
}

/// The render-error state: what failed, and Reload.
fn error_page(why: String, reload: impl Fn() + 'static) -> impl IntoElement {
    view().flex_1().items_center().justify_center().p_8().child(
        layout::card()
            .test_id("errors-render-page")
            .role(AccessibilityRole::Alert)
            .max_w(px(480.0))
            .items_center()
            .gap_3()
            .child(
                text(locale::text("errors.render.failed"))
                    .text_lg()
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(move || theme().destructive),
            )
            .child(text::muted(why))
            .child(button_with(
                locale::text("errors.render.reload"),
                ButtonVariant::Primary,
                ButtonSize::Medium,
                false,
                None,
                reload,
            )),
    )
}
