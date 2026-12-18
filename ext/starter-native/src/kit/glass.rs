//! The kit's Liquid Glass controls and the window material.

use nsh_core::{AccessibilityRole, Color, JsonValue, prelude::*};

use crate::access::{plain, reported, sized};
use crate::json::{strings, tint_json};
use crate::native::{KIT_GLASS_BAR, KIT_GLASS_BUTTON, KIT_MATERIAL};

/// The material of a [`NativeMaterial`], as AppKit names it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, PropEnum)]
pub enum MaterialStyle {
    /// Behind a window's title bar.
    Titlebar,
    /// Behind a sidebar.
    Sidebar,
    /// Behind a whole window.
    Window,
    /// Behind a page's content, under what is on it.
    #[default]
    UnderPage,
}

/// The props of [`NativeGlassButton`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeGlassButtonProps {
    /// Its title; empty for a symbol alone.
    pub title: Prop<SharedString>,
    /// The SF Symbol before the title (`"plus"`); empty for none.
    pub symbol: Prop<SharedString>,
    /// Tinted with `tint` rather than clear.
    #[prop(default)]
    pub prominent: Prop<bool>,
    /// The tint, as a CSS colour; the system's own when left out.
    pub tint: Prop<Option<Color>>,
}

/// The events of a [`NativeGlassButton`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeGlassButtonEvent {
    /// The button was pressed.
    Press,
}

/// A `UIButton` or `NSButton` in Liquid Glass (iOS 26, macOS 26; the
/// filled or grey look before) with `title` and `symbol`, tinted with
/// `tint`; pressing it reports `onPress`. Elsewhere than iOS and macOS it
/// renders an empty view.
#[component]
pub fn NativeGlassButton(
    props: NativeGlassButtonProps,
    cx: Scope<NativeGlassButtonEvent>,
) -> impl IntoElement {
    let view = native(KIT_GLASS_BUTTON)
        .prop("title", move || {
            JsonValue::from(props.title.get().to_string())
        })
        .prop("symbol", move || {
            JsonValue::from(props.symbol.get().to_string())
        })
        .prop("style", move || {
            JsonValue::from(if props.prominent.get() {
                "prominent"
            } else {
                "regular"
            })
        })
        .prop("tint", move || tint_json(props.tint.get()))
        .on_native_event(move |event: &NativeEvent| {
            if event.data["index"].is_number() {
                cx.emit(NativeGlassButtonEvent::Press);
            }
        })
        .on_press(move |_: &()| cx.emit(NativeGlassButtonEvent::Press));
    let (width, height) = if cfg!(target_os = "ios") {
        (110.0, 44.0)
    } else {
        (110.0, 28.0)
    };
    sized(
        reported(
            view,
            AccessibilityRole::Button,
            move || Some(props.title.get()),
            plain,
        ),
        width,
        height,
    )
    .self_start()
}

/// The props of [`NativeIconButton`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeIconButtonProps {
    /// The SF Symbol it shows (`"sidebar.leading"`).
    pub symbol: Prop<SharedString>,
    /// What screen readers and its tooltip say.
    pub text: Prop<SharedString>,
}

/// The events of a [`NativeIconButton`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeIconButtonEvent {
    /// The button was pressed.
    Press,
}

/// A 32-point Liquid Glass button showing `symbol` alone, with `text` as
/// its accessibility label and tooltip (the size of a window's traffic
/// lights); pressing it reports `onPress`. Elsewhere than iOS and macOS it
/// renders an empty view.
#[component]
pub fn NativeIconButton(
    props: NativeIconButtonProps,
    cx: Scope<NativeIconButtonEvent>,
) -> impl IntoElement {
    let view = native(KIT_GLASS_BUTTON)
        .prop("title", JsonValue::from(""))
        .prop("symbol", move || {
            JsonValue::from(props.symbol.get().to_string())
        })
        .prop("style", JsonValue::from("regular"))
        .prop("text", move || {
            JsonValue::from(props.text.get().to_string())
        })
        .on_native_event(move |event: &NativeEvent| {
            if event.data["index"].is_number() {
                cx.emit(NativeIconButtonEvent::Press);
            }
        })
        .on_press(move |_: &()| cx.emit(NativeIconButtonEvent::Press));
    sized(
        reported(
            view,
            AccessibilityRole::Button,
            move || Some(props.text.get()),
            plain,
        ),
        32.0,
        32.0,
    )
}

/// The props of [`NativeGlassBar`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeGlassBarProps {
    /// The SF Symbols of its buttons, in order.
    pub symbols: Prop<Vec<SharedString>>,
    /// What screen readers say of each button, in order.
    pub labels: Prop<Vec<SharedString>>,
    /// Clear glass rather than regular.
    #[prop(default)]
    pub clear: Prop<bool>,
    /// What screen readers call the bar.
    pub label: Prop<Option<SharedString>>,
}

/// The events of a [`NativeGlassBar`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeGlassBarEvent {
    /// A button was pressed: its index.
    #[args(index)]
    Change(f64),
}

/// A Liquid Glass bar (a `UIGlassEffect` or `NSGlassEffectView`; a blur
/// before) of symbol buttons with tooltips from `labels`; pressing one
/// reports `onChange` with its index. Elsewhere than iOS and macOS it
/// renders an empty view.
#[component]
pub fn NativeGlassBar(
    props: NativeGlassBarProps,
    cx: Scope<NativeGlassBarEvent>,
) -> impl IntoElement {
    let view = native(KIT_GLASS_BAR)
        .prop("items", move || strings(&props.symbols.get()))
        .prop("bodies", move || strings(&props.labels.get()))
        .prop("style", move || {
            JsonValue::from(if props.clear.get() {
                "clear"
            } else {
                "regular"
            })
        })
        .on_native_event(move |event: &NativeEvent| {
            if let Some(index) = event.data["index"].as_u64() {
                cx.emit(NativeGlassBarEvent::Change(index as f64));
            }
        });
    sized(
        reported(
            view,
            AccessibilityRole::Toolbar,
            move || props.label.get(),
            plain,
        ),
        240.0,
        32.0,
    )
    .self_start()
}

/// The props of [`NativeMaterial`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeMaterialProps {
    /// Which material.
    pub material: Prop<MaterialStyle>,
}

/// An `NSVisualEffectView` filling its parent with the window's `style`
/// material, behind what is on it; it takes no touches. Elsewhere than
/// macOS it renders an empty view.
#[component]
pub fn NativeMaterial(props: NativeMaterialProps) -> impl IntoElement {
    native(KIT_MATERIAL)
        .prop("style", move || {
            JsonValue::from(props.material.get().js_name())
        })
        .absolute()
        .inset_0()
}
