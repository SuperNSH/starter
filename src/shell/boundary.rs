//! The root error boundary around every page: a page whose view, binding,
//! listener or effect panics is swapped for a note with Try again, and
//! the failure goes to the error surface (`store::errors`).

use nsh_base::theme;
use nsh_core::prelude::*;

use crate::{
    error::AppError,
    store::{errors, locale},
    ui::button::{ButtonSize, ButtonVariant, button_with},
};

/// `content`, or the failure note once something under it panicked.
pub fn page_boundary(content: impl Fn() -> AnyElement + 'static) -> AnyElement {
    catch_error(content, |error, reset| {
        errors::report_error(
            AppError::new(
                "internal",
                rust_i18n::t!("shell.boundary.title").to_string(),
            )
            .detail(error.to_string()),
        );
        fallback(error.to_string(), move || reset.reset())
    })
}

fn fallback(why: String, retry: impl Fn() + 'static) -> impl IntoElement {
    view()
        .test_id("page-failed")
        .flex_1()
        .items_center()
        .justify_center()
        .gap_3()
        .p_6()
        .child(
            text(locale::text("shell.boundary.title"))
                .font_weight(FontWeight::SEMIBOLD)
                .text_color(move || theme().destructive),
        )
        .child(
            text(why)
                .text_sm()
                .text_color(move || theme().muted_foreground),
        )
        .child(button_with(
            locale::text("shell.boundary.retry"),
            ButtonVariant::Outline,
            ButtonSize::Medium,
            false,
            None,
            retry,
        ))
}
