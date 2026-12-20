//! What each native control reports to assistive technologies, and its size:
//! one helper per part, so each control adds only its own values.

use nsh_core::{AccessibilityState, AccessibilityValue, Checked, element::NativeView, prelude::*};

/// A control's role, name and state, as its platform view reports them.
pub(crate) fn reported(
    view: NativeView,
    role: AccessibilityRole,
    name: impl Fn() -> Option<SharedString> + 'static,
    state: impl Fn() -> AccessibilityState + 'static,
) -> NativeView {
    view.role(role)
        .optional_label(name)
        .accessibility_state(state)
}

/// Gives a control at least `height`, for one whose width fills its row.
pub(crate) fn tall(view: NativeView, height: f32) -> NativeView {
    view.min_h(px(height))
}

/// Gives a control at least its platform's size: the platform view reports
/// the size it draws at, and a headless run, which has none, keeps this one
/// so the view stays on screen to the driver and to screen readers.
pub(crate) fn sized(view: NativeView, width: f32, height: f32) -> NativeView {
    view.min_w(px(width)).min_h(px(height))
}

/// A checkbox's or switch's state: checked when `on`.
pub(crate) fn checked(on: bool) -> AccessibilityState {
    AccessibilityState {
        checked: Some(if on { Checked::True } else { Checked::False }),
        ..AccessibilityState::default()
    }
}

/// A control with no state of its own.
pub(crate) fn plain() -> AccessibilityState {
    AccessibilityState::default()
}

/// A control's value as text: the chosen item, the text typed.
pub(crate) fn text_value(text: &str) -> AccessibilityValue {
    AccessibilityValue {
        text: Some(text.into()),
        ..AccessibilityValue::default()
    }
}

/// The item at `at` as the value of a choosing control; none when there is none.
pub(crate) fn chosen(items: &[SharedString], at: Option<f64>) -> Option<AccessibilityValue> {
    at.and_then(|at| items.get(at as usize))
        .map(|item| text_value(item))
}

/// A number between `min` and `max`, at `now`.
pub(crate) fn number_value(now: f64, min: f64, max: f64) -> AccessibilityValue {
    AccessibilityValue {
        now: Some(now as f32),
        min: Some(min as f32),
        max: Some(max as f32),
        ..AccessibilityValue::default()
    }
}
