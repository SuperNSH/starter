//! The UIKit and AppKit controls the showcase puts next to the app's own:
//! a button, a switch and a segmented control.

use nsh_core::{AccessibilityRole, Checked, Color, JsonValue, prelude::*};

use crate::access::{chosen, plain, reported, sized};
use crate::json::tint_json;
use crate::native::{NATIVE_BUTTON, NATIVE_SEGMENTED, NATIVE_SWITCH};

/// The look of a [`NativeButton`].
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, PropEnum)]
pub enum NativeButtonStyle {
    /// The tint fills the button.
    #[default]
    Filled,
    /// The tint colours a translucent button.
    Tinted,
    /// Grey, whatever the tint.
    Gray,
    /// The title and symbol alone, no border.
    Plain,
    /// Liquid Glass (iOS 26, macOS 26); the filled look before those.
    Glass,
}

/// The props of [`NativeButton`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeButtonProps {
    /// Its title.
    pub title: Prop<SharedString>,
    /// Its look.
    #[prop(default)]
    pub variant: Prop<NativeButtonStyle>,
    /// The SF Symbol shown before the title (`"plus"`); none shows the
    /// title alone.
    pub symbol: Prop<Option<SharedString>>,
    /// The accent, as a CSS colour; the system's own when left out.
    pub tint: Prop<Option<Color>>,
    /// Its accessible name, for a button showing its symbol alone; the
    /// title otherwise.
    pub label: Prop<Option<SharedString>>,
}

/// The events of a [`NativeButton`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeButtonEvent {
    /// The button was pressed.
    Press,
}

/// A `UIButton`, `NSButton` or Android `Button` with `title`, `symbol`
/// (not on Android) and `style`, tinted with `tint`; pressing it reports
/// `onPress`. It takes the width it needs. Elsewhere than iOS, macOS and
/// Android it renders an empty view.
#[component]
pub fn NativeButton(props: NativeButtonProps, cx: Scope<NativeButtonEvent>) -> impl IntoElement {
    let view = native(NATIVE_BUTTON)
        .prop("title", move || {
            JsonValue::from(props.title.get().to_string())
        })
        .prop("style", move || {
            JsonValue::from(props.variant.get().js_name())
        })
        .prop("symbol", move || {
            JsonValue::from(props.symbol.get().map(|s| s.to_string()))
        })
        .prop("tint", move || tint_json(props.tint.get()))
        .prop("dark", move || JsonValue::from(dark()))
        .on_native_event(move |event: &NativeEvent| {
            if &*event.name == "press" {
                cx.emit(NativeButtonEvent::Press);
            }
        });
    let name = move || {
        props
            .label
            .get()
            .or_else(|| Some(props.title.get()).filter(|title| !title.is_empty()))
    };
    reported(view, AccessibilityRole::Button, name, plain).self_start()
}

/// The props of [`NativeSwitch`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeSwitchProps {
    /// On or off: the app owns the value and passes back what `onChange`
    /// reported.
    pub on: Prop<bool>,
    /// The colour of the on state, as a CSS colour; the system's own when
    /// left out, and on a macOS whose `NSSwitch` cannot take one.
    pub tint: Prop<Option<Color>>,
    /// Its accessible name: what screen readers say, and what `role:switch[<name>]` matches.
    pub label: Prop<Option<SharedString>>,
}

/// The events of a [`NativeSwitch`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeSwitchEvent {
    /// The switch was tapped: the value it asks for.
    #[args(on)]
    Change(bool),
}

/// A `UISwitch`, `NSSwitch` or Android `Switch` showing `on`; tapping it
/// reports `onChange` with the value it asks for, which the app passes back
/// as `on`. Elsewhere than iOS, macOS and Android it renders an empty view.
#[component]
pub fn NativeSwitch(props: NativeSwitchProps, cx: Scope<NativeSwitchEvent>) -> impl IntoElement {
    let (width, height) = if cfg!(target_os = "ios") {
        (63.0, 28.0)
    } else {
        (38.0, 22.0)
    };
    let view = native(NATIVE_SWITCH)
        .prop("on", move || JsonValue::from(props.on.get()))
        .prop("tint", move || tint_json(props.tint.get()))
        .prop("dark", move || JsonValue::from(dark()))
        .role(AccessibilityRole::Switch)
        .optional_label(props.label)
        .accessibility_state(move || AccessibilityState {
            checked: Some(if props.on.get() {
                Checked::True
            } else {
                Checked::False
            }),
            ..AccessibilityState::default()
        })
        .on_native_event(move |event: &NativeEvent| {
            if &*event.name == "change"
                && let Some(on) = event.data["on"].as_bool()
            {
                cx.emit(NativeSwitchEvent::Change(on));
            }
        })
        .on_press(move |_: &()| cx.emit(NativeSwitchEvent::Change(!props.on.get_untracked())));
    sized(view, width, height).self_start()
}

/// The props of [`NativeSegmented`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeSegmentedProps {
    /// The segments, in order.
    pub items: Prop<Vec<SharedString>>,
    /// The selected segment's index.
    pub selected: Prop<f64>,
    /// The colour of the selected segment, as a CSS colour; the system's
    /// own when left out.
    pub tint: Prop<Option<Color>>,
    /// What screen readers call the control.
    pub label: Prop<Option<SharedString>>,
}

/// The events of a [`NativeSegmented`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeSegmentedEvent {
    /// A segment was chosen: its index.
    #[args(index)]
    Change(f64),
}

/// A `UISegmentedControl` or `NSSegmentedControl` with `items`, showing
/// `selected`; choosing a segment reports `onChange` with its index.
/// Elsewhere than iOS and macOS it renders an empty view.
#[component]
pub fn NativeSegmented(
    props: NativeSegmentedProps,
    cx: Scope<NativeSegmentedEvent>,
) -> impl IntoElement {
    let view = native(NATIVE_SEGMENTED)
        .prop("items", move || {
            JsonValue::from(
                props
                    .items
                    .get()
                    .iter()
                    .map(|item| item.to_string())
                    .collect::<Vec<_>>(),
            )
        })
        .prop("selected", move || JsonValue::from(props.selected.get()))
        .prop("tint", move || tint_json(props.tint.get()))
        .on_native_event(move |event: &NativeEvent| {
            if &*event.name == "change"
                && let Some(index) = event.data["index"].as_u64()
            {
                cx.emit(NativeSegmentedEvent::Change(index as f64));
            }
        });
    sized(
        reported(
            view,
            AccessibilityRole::Radiogroup,
            move || props.label.get(),
            plain,
        )
        .accessibility_value(move || chosen(&props.items.get(), Some(props.selected.get()))),
        200.0,
        24.0,
    )
    .self_start()
}
