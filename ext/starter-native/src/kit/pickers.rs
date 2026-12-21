//! The kit's pickers: a date picker and a colour well.

use nsh_core::{AccessibilityRole, Color, JsonValue, prelude::*};

use crate::access::{plain, reported, sized};
use crate::json::{color_json, number, tint_json};
use crate::native::{KIT_COLOR, KIT_DATE};

/// The look of a [`NativeDatePicker`].
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, PropEnum)]
pub enum DatePickerStyle {
    /// The compact field that opens a calendar.
    #[default]
    Compact,
    /// The calendar itself.
    Calendar,
    /// The compact field of hours and minutes.
    Time,
}

/// The props of [`NativeDatePicker`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeDatePickerProps {
    /// Its look.
    #[prop(default)]
    pub look: Prop<DatePickerStyle>,
    /// The day shown, as milliseconds since the Unix epoch at 12:00 UTC of
    /// that day, or with `time` the instant whose local hours and minutes
    /// show; none shows today's.
    pub value: Prop<Option<f64>>,
    /// The colour of the picked day, as a CSS colour; the system's own
    /// when left out.
    pub tint: Prop<Option<Color>>,
    /// What screen readers call the picker.
    pub label: Prop<Option<SharedString>>,
    /// With `time`, how it counts the hours: `"h12"` (2:30 PM) or `"h23"`
    /// (14:30); the user's setting when left out.
    pub hour_cycle: Prop<Option<SharedString>>,
}

/// The events of a [`NativeDatePicker`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeDatePickerEvent {
    /// A day was picked: milliseconds since the Unix epoch at 12:00 UTC of
    /// that day.
    #[args(value)]
    Change(f64),
}

/// A `UIDatePicker` or `NSDatePicker` (year, month and day, or hours and
/// minutes with `time`) showing `value`; picking reports `onChange` with
/// milliseconds since the epoch (12:00 UTC of the day picked). Elsewhere than iOS and macOS it renders an empty view.
#[component]
pub fn NativeDatePicker(
    props: NativeDatePickerProps,
    cx: Scope<NativeDatePickerEvent>,
) -> impl IntoElement {
    let view = native(KIT_DATE)
        .prop("style", move || JsonValue::from(props.look.get().js_name()))
        .prop("value", move || {
            number(props.value.get().map_or(f64::NAN, |ms| ms / 1000.0))
        })
        .prop("tint", move || tint_json(props.tint.get()))
        .prop("hourCycle", move || {
            JsonValue::from(
                props
                    .hour_cycle
                    .get()
                    .map(|c| c.to_string())
                    .unwrap_or_default(),
            )
        })
        .on_native_event(move |event: &NativeEvent| {
            if let Some(seconds) = event.data["value"].as_f64() {
                cx.emit(NativeDatePickerEvent::Change(seconds * 1000.0));
            }
        });
    sized(
        reported(
            view,
            AccessibilityRole::Textbox,
            move || props.label.get(),
            plain,
        ),
        160.0,
        27.0,
    )
    .self_start()
}

/// The props of [`NativeColorWell`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeColorWellProps {
    /// The colour shown, as a CSS colour; none shows black.
    pub value: Prop<Option<Color>>,
    /// What screen readers call the well.
    pub label: Prop<Option<SharedString>>,
}

/// The events of a [`NativeColorWell`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeColorWellEvent {
    /// A colour was picked, as a CSS colour.
    #[args(color)]
    Change(Color),
}

/// A `UIColorWell` or `NSColorWell` showing `value`; picking a colour
/// reports `onChange` with it. Elsewhere than iOS and macOS it renders an
/// empty view.
#[component]
pub fn NativeColorWell(
    props: NativeColorWellProps,
    cx: Scope<NativeColorWellEvent>,
) -> impl IntoElement {
    let view = native(KIT_COLOR)
        .prop("color", move || tint_json(props.value.get()))
        .on_native_event(move |event: &NativeEvent| {
            if let Some(color) = color_json(&event.data["rgb"]) {
                cx.emit(NativeColorWellEvent::Change(color));
            }
        });
    sized(
        reported(
            view,
            AccessibilityRole::Button,
            move || props.label.get(),
            plain,
        ),
        44.0,
        24.0,
    )
    .self_start()
}
