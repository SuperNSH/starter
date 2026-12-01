//! A panicking child inside an error boundary (`catch_error`): the failed
//! part goes, the fallback shows why, and Reset makes it again.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::log::Log;
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    text,
};

/// The section: a trigger and the guarded widget.
pub fn boundary(log: Log) -> impl IntoElement {
    let broken = signal(false);
    view()
        .gap_3()
        .child(view().flex_row().child(button_with(
            "Crash the widget",
            ButtonVariant::Danger,
            ButtonSize::Medium,
            move || broken.get(),
            None,
            move || broken.set(true),
        )))
        .child(catch_error(
            move || widget(broken),
            move |error, reset| {
                log.record("panic", error.message.clone(), "Boundary");
                fallback(error.to_string(), move || {
                    broken.set(false);
                    reset.reset();
                })
            },
        ))
}

/// A price widget whose binding panics once `broken` is set, as a bug in
/// a view would.
fn widget(broken: Signal<bool>) -> impl IntoElement {
    view()
        .test_id("errors-widget")
        .px_3()
        .py_2()
        .rounded_md()
        .border_1()
        .border_color(move || theme().border)
        .child(
            text(move || {
                assert!(
                    !broken.get(),
                    "the price widget read a missing field `price`"
                );
                "Price: $12.00".to_owned()
            })
            .text_sm(),
        )
}

fn fallback(why: String, reset: impl Fn() + 'static) -> impl IntoElement {
    view()
        .test_id("errors-fallback")
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap_3()
        .px_3()
        .py_2()
        .rounded_md()
        .border_1()
        .border_color(move || theme().destructive)
        .child(
            view()
                .flex_1()
                .min_w(px(200.0))
                .gap_0p5()
                .child(
                    text("This part of the page failed.")
                        .text_sm()
                        .text_color(move || theme().destructive),
                )
                .child(text::muted(why)),
        )
        .child(button_with(
            "Reset",
            ButtonVariant::Outline,
            ButtonSize::Small,
            false,
            Some("Reset the widget"),
            reset,
        ))
}
