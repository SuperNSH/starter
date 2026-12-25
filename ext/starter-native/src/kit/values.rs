//! The kit's numeric controls: a slider, a stepper, a progress bar and a
//! spinner.

use nsh_core::{AccessibilityRole, Color, JsonValue, prelude::*};

use crate::access::{number_value, plain, reported, sized, tall};
use crate::json::{number, tint_json};
use crate::native::{KIT_PROGRESS, KIT_SLIDER, KIT_SPINNER, KIT_STEPPER};

/// The props of [`NativeSlider`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeSliderProps {
    /// Its value, which the app owns and passes back from `onChange`.
    pub value: Prop<f64>,
    /// The value at the left end.
    #[prop(default)]
    pub min: Prop<f64>,
    /// The value at the right end (1).
    #[prop(default = 1.0)]
    pub max: Prop<f64>,
    /// Stands it upright, `min` at the bottom, filling its box's height;
    /// macOS only, since `UISlider` and `SeekBar` have no upright form.
    #[prop(default)]
    pub vertical: Prop<bool>,
    /// The colour of the track's filled part, as a CSS colour; the
    /// system's own when left out.
    pub tint: Prop<Option<Color>>,
    /// What screen readers call the slider.
    pub label: Prop<Option<SharedString>>,
}

/// The events of a [`NativeSlider`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeSliderEvent {
    /// The thumb moved (while it moves): the value it is at.
    #[args(value)]
    Change(f64),
}

/// A `UISlider`, `NSSlider` or Android `SeekBar` from `min` to `max` at
/// `value`; moving it reports `onChange` with the value, which the app
/// passes back. It fills its row's width. Elsewhere than iOS, macOS and
/// Android it renders an empty view.
#[component]
pub fn NativeSlider(props: NativeSliderProps, cx: Scope<NativeSliderEvent>) -> impl IntoElement {
    let view = native(KIT_SLIDER)
        .prop("min", move || number(props.min.get()))
        .prop("max", move || number(props.max.get()))
        .prop("value", move || number(props.value.get()))
        .prop("vertical", move || JsonValue::from(props.vertical.get()))
        .prop("tint", move || tint_json(props.tint.get()))
        .prop("dark", move || JsonValue::from(dark()))
        .on_native_event(move |event: &NativeEvent| {
            if let Some(value) = event.data["value"].as_f64() {
                cx.emit(NativeSliderEvent::Change(value));
            }
        })
        .w_full();
    let height = if cfg!(target_os = "ios") { 31.0 } else { 22.0 };
    tall(
        reported(
            view,
            AccessibilityRole::Adjustable,
            move || props.label.get(),
            plain,
        )
        .accessibility_value(move || {
            Some(number_value(
                props.value.get(),
                props.min.get(),
                props.max.get(),
            ))
        }),
        height,
    )
}

/// The props of [`NativeStepper`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeStepperProps {
    /// Its value, which the app owns and passes back from `onChange`.
    pub value: Prop<f64>,
    /// The lowest value.
    #[prop(default)]
    pub min: Prop<f64>,
    /// The highest value (1).
    #[prop(default = 1.0)]
    pub max: Prop<f64>,
    /// How much one press adds or subtracts (1).
    #[prop(default = 1.0)]
    pub step: Prop<f64>,
    /// The colour of the arrows, as a CSS colour; the system's own when
    /// left out.
    pub tint: Prop<Option<Color>>,
    /// What screen readers call the stepper.
    pub label: Prop<Option<SharedString>>,
}

/// The events of a [`NativeStepper`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeStepperEvent {
    /// A chevron was pressed: the value it is at.
    #[args(value)]
    Change(f64),
}

/// A `UIStepper` or `NSStepper` counting `value` by `step` between `min`
/// and `max`; a press reports `onChange` with the value, which the app
/// passes back. Elsewhere than iOS and macOS it renders an empty view.
#[component]
pub fn NativeStepper(props: NativeStepperProps, cx: Scope<NativeStepperEvent>) -> impl IntoElement {
    let view = native(KIT_STEPPER)
        .prop("min", move || number(props.min.get()))
        .prop("max", move || number(props.max.get()))
        .prop("step", move || number(props.step.get()))
        .prop("value", move || number(props.value.get()))
        .prop("tint", move || tint_json(props.tint.get()))
        .on_native_event(move |event: &NativeEvent| {
            if let Some(value) = event.data["value"].as_f64() {
                cx.emit(NativeStepperEvent::Change(value));
            }
        });
    let (width, height) = if cfg!(target_os = "ios") {
        (94.0, 29.0)
    } else {
        (19.0, 27.0)
    };
    sized(
        reported(
            view,
            AccessibilityRole::Spinbutton,
            move || props.label.get(),
            plain,
        )
        .accessibility_value(move || {
            Some(number_value(
                props.value.get(),
                props.min.get(),
                props.max.get(),
            ))
        }),
        width,
        height,
    )
    .self_start()
}

/// The props of [`NativeProgress`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeProgressProps {
    /// How much is done, from 0 to 1.
    pub value: Prop<f64>,
    /// The colour of the done part, as a CSS colour; the system's own
    /// when left out.
    pub tint: Prop<Option<Color>>,
    /// What screen readers call the bar.
    pub label: Prop<Option<SharedString>>,
}

/// A `UIProgressView`, `NSProgressIndicator` or Android `ProgressBar` bar
/// filled to `value` (0 to 1). It fills its row's width. Elsewhere than iOS,
/// macOS and Android it renders an empty view.
#[component]
pub fn NativeProgress(props: NativeProgressProps) -> impl IntoElement {
    let view = native(KIT_PROGRESS)
        .prop("value", move || number(props.value.get()))
        .prop("tint", move || tint_json(props.tint.get()))
        .prop("dark", move || JsonValue::from(dark()))
        .w_full();
    let height = if cfg!(target_os = "ios") { 4.0 } else { 20.0 };
    tall(
        reported(
            view,
            AccessibilityRole::Progressbar,
            move || props.label.get(),
            plain,
        )
        .accessibility_value(move || Some(number_value(props.value.get(), 0.0, 1.0))),
        height,
    )
}

/// The props of [`NativeSpinner`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeSpinnerProps {
    /// The accent, as a CSS colour; the system's own when left out.
    pub tint: Prop<Option<Color>>,
}

/// A `UIActivityIndicatorView`, `NSProgressIndicator` or Android
/// `ProgressBar` spinner that turns while it shows. Elsewhere than iOS, macOS
/// and Android it renders an empty view.
#[component]
pub fn NativeSpinner(props: NativeSpinnerProps) -> impl IntoElement {
    native(KIT_SPINNER)
        .prop("tint", move || tint_json(props.tint.get()))
        .prop("dark", move || JsonValue::from(dark()))
        .self_start()
}
