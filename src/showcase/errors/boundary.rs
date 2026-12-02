//! Panicking children inside an error boundary (`catch_error`): a missing
//! field, a division by zero and an index out of bounds, each a real Rust
//! panic in a binding. The failed part goes, the fallback shows the
//! panic's own message, and Reset makes it again.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::log::Log;
use crate::store::locale;
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    text,
};

/// The bug the widget has, if any.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
enum Fault {
    #[default]
    None,
    MissingField,
    DivideByZero,
    OutOfBounds,
}

/// The price tiers the widget indexes; one, so index 3 is past its end.
const TIERS: [u32; 1] = [1200];

/// The widget's price line: panics as `fault` says, as a bug in a view would.
fn price(fault: Fault) -> String {
    assert!(
        fault != Fault::MissingField,
        "the price widget read a missing field `price`"
    );
    let seats = u32::from(fault != Fault::DivideByZero);
    let tier = if fault == Fault::OutOfBounds { 3 } else { 0 };
    let cents = TIERS[tier] / seats;
    format!("Price: ${}.{:02}", cents / 100, cents % 100)
}

/// The section: the triggers and the guarded widget.
pub fn boundary(log: Log) -> impl IntoElement {
    let fault = signal(Fault::None);
    let trigger = move |key: &'static str, kind: Fault| {
        button_with(
            locale::text(key),
            ButtonVariant::Danger,
            ButtonSize::Medium,
            move || fault.get() != Fault::None,
            None,
            move || fault.set(kind),
        )
    };
    view()
        .gap_3()
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .gap_2()
                .child(trigger("errors.boundary.crash", Fault::MissingField))
                .child(trigger("errors.boundary.divide", Fault::DivideByZero))
                .child(trigger("errors.boundary.index", Fault::OutOfBounds)),
        )
        .child(catch_error(
            move || widget(fault),
            move |error, reset| {
                log.record("panic", error.message.clone(), "Boundary");
                fallback(error.to_string(), move || {
                    fault.set(Fault::None);
                    reset.reset();
                })
            },
        ))
}

fn widget(fault: Signal<Fault>) -> impl IntoElement {
    view()
        .test_id("errors-widget")
        .px_3()
        .py_2()
        .rounded_md()
        .border_1()
        .border_color(move || theme().border)
        .child(text(move || price(fault.get())).text_sm())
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
                    text(locale::text("errors.boundary.failed"))
                        .text_sm()
                        .text_color(move || theme().destructive),
                )
                .child(text::muted(why)),
        )
        .child(button_with(
            locale::text("errors.boundary.reset"),
            ButtonVariant::Outline,
            ButtonSize::Small,
            false,
            Some("Reset the widget"),
            reset,
        ))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn panic_of(fault: Fault) -> String {
        let caught = std::panic::catch_unwind(|| price(fault)).expect_err("it panics");
        caught
            .downcast_ref::<String>()
            .cloned()
            .or_else(|| caught.downcast_ref::<&str>().map(|s| (*s).to_owned()))
            .unwrap_or_default()
    }

    #[test]
    fn each_fault_is_a_real_panic_and_none_prices() {
        assert_eq!(price(Fault::None), "Price: $12.00");
        assert_eq!(panic_of(Fault::DivideByZero), "attempt to divide by zero");
        assert_eq!(
            panic_of(Fault::OutOfBounds),
            "index out of bounds: the len is 1 but the index is 3"
        );
        assert!(panic_of(Fault::MissingField).contains("missing field `price`"));
    }
}
