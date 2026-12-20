//! The kit's choosing controls: a checkbox, a radio group, a pop-up and a
//! tab view.

use nsh_core::{Color, JsonValue, prelude::*};

use crate::access::{checked, chosen, plain, reported, sized, tall};
use crate::json::{strings, tint_json};
use crate::native::{KIT_CHECKBOX, KIT_POPUP, KIT_RADIO, KIT_TABS};

const CHECKBOX_HEIGHT: f32 = if cfg!(target_os = "ios") { 44.0 } else { 22.0 };
const POPUP_HEIGHT: f32 = if cfg!(target_os = "macos") {
    32.0
} else {
    44.0
};

/// The props of [`NativeCheckbox`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeCheckboxProps {
    /// The text beside the box.
    pub title: Prop<SharedString>,
    /// Checked or not: the app owns the value and passes back what
    /// `onChange` reported.
    pub on: Prop<bool>,
    /// The accent, as a CSS colour; the system's own when left out.
    pub tint: Prop<Option<Color>>,
}

/// The events of a [`NativeCheckbox`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeCheckboxEvent {
    /// The box was clicked: the value it asks for.
    #[args(on)]
    Change(bool),
}

/// An `NSButton` checkbox, a `UIButton` showing a checkbox symbol or an
/// Android `CheckBox` with `title`, checked when `on`; clicking it reports
/// `onChange` with the value it asks for. `tint` colours the box, never the
/// title. Elsewhere than iOS, macOS and Android it renders an empty view.
#[component]
pub fn NativeCheckbox(
    props: NativeCheckboxProps,
    cx: Scope<NativeCheckboxEvent>,
) -> impl IntoElement {
    let view = native(KIT_CHECKBOX)
        .prop("title", move || {
            JsonValue::from(props.title.get().to_string())
        })
        .prop("on", move || JsonValue::from(props.on.get()))
        .prop("tint", move || tint_json(props.tint.get()))
        .prop("dark", move || JsonValue::from(dark()))
        .on_native_event(move |event: &NativeEvent| {
            if let Some(on) = event.data["on"].as_bool() {
                cx.emit(NativeCheckboxEvent::Change(on));
            }
        })
        .on_press(move |_: &()| cx.emit(NativeCheckboxEvent::Change(!props.on.get_untracked())));
    sized(
        reported(
            view,
            AccessibilityRole::Checkbox,
            move || Some(props.title.get()),
            move || checked(props.on.get()),
        ),
        120.0,
        CHECKBOX_HEIGHT,
    )
    .self_start()
}

/// The props of [`NativeRadioGroup`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeRadioGroupProps {
    /// The options, in order.
    pub items: Prop<Vec<SharedString>>,
    /// The chosen option's index; none when the value is not among them.
    pub selected: Prop<Option<f64>>,
    /// The accent, as a CSS colour; the system's own when left out.
    pub tint: Prop<Option<Color>>,
    /// What screen readers call the group.
    pub label: Prop<Option<SharedString>>,
}

/// The events of [`NativeRadioGroup`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeRadioGroupEvent {
    /// An option was chosen: its index.
    #[args(index)]
    Change(f64),
}

/// A column of `NSButton` radios or an Android `RadioGroup`, one per item,
/// the one at `selected` on; choosing one reports `onChange` with its index.
/// Elsewhere than macOS and Android it renders an empty view.
#[component]
pub fn NativeRadioGroup(
    props: NativeRadioGroupProps,
    cx: Scope<NativeRadioGroupEvent>,
) -> impl IntoElement {
    let view = native(KIT_RADIO)
        .prop("items", move || strings(&props.items.get()))
        .prop("selected", move || {
            JsonValue::from(props.selected.get().map_or(-1_i64, |at| at as i64))
        })
        .prop("tint", move || tint_json(props.tint.get()))
        .prop("dark", move || JsonValue::from(dark()))
        .on_native_event(move |event: &NativeEvent| {
            if let Some(index) = event.data["index"].as_u64() {
                cx.emit(NativeRadioGroupEvent::Change(index as f64));
            }
        });
    sized(
        reported(
            view,
            AccessibilityRole::Radiogroup,
            move || props.label.get(),
            plain,
        )
        .accessibility_value(move || chosen(&props.items.get(), props.selected.get())),
        160.0,
        80.0,
    )
    .self_start()
}

/// The props of [`NativePopup`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativePopupProps {
    /// The options, in order.
    pub items: Prop<Vec<SharedString>>,
    /// The chosen option's index.
    #[prop(default)]
    pub selected: Prop<f64>,
    /// The colour of the chosen item, as a CSS colour; the system's own
    /// when left out.
    pub tint: Prop<Option<Color>>,
    /// What screen readers call the pop-up.
    pub label: Prop<Option<SharedString>>,
}

/// The events of a [`NativePopup`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativePopupEvent {
    /// An option was chosen: its index.
    #[args(index)]
    Change(f64),
}

/// An `NSPopUpButton`, a `UIButton` with a menu or an Android `Spinner`,
/// listing `items` with `selected` shown; choosing one reports `onChange`
/// with its index. At least 32 points tall on macOS and 44 elsewhere, as wide
/// as its title unless its style gives it a width. Elsewhere than iOS, macOS
/// and Android it renders an empty view.
#[component]
pub fn NativePopup(props: NativePopupProps, cx: Scope<NativePopupEvent>) -> impl IntoElement {
    let view = native(KIT_POPUP)
        .prop("items", move || strings(&props.items.get()))
        .prop("selected", move || JsonValue::from(props.selected.get()))
        .prop("tint", move || tint_json(props.tint.get()))
        .prop("dark", move || JsonValue::from(dark()))
        .on_native_event(move |event: &NativeEvent| {
            if let Some(index) = event.data["index"].as_u64() {
                cx.emit(NativePopupEvent::Change(index as f64));
            }
        });
    sized(
        reported(
            view,
            AccessibilityRole::Combobox,
            move || props.label.get(),
            plain,
        )
        .accessibility_value(move || chosen(&props.items.get(), Some(props.selected.get()))),
        160.0,
        POPUP_HEIGHT,
    )
    .self_start()
}

/// The props of [`NativeTabs`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeTabsProps {
    /// The tabs' titles, in order.
    pub items: Prop<Vec<SharedString>>,
    /// What each tab shows, in order.
    pub bodies: Prop<Vec<SharedString>>,
    /// The selected tab's index.
    pub selected: Prop<f64>,
    /// What screen readers call the tab view.
    pub label: Prop<Option<SharedString>>,
}

/// The events of [`NativeTabs`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeTabsEvent {
    /// A tab was chosen: its index.
    #[args(index)]
    Change(f64),
}

/// An `NSSegmentedControl` over a box showing the selected tab's `bodies`
/// text, 150 points tall; choosing a tab reports `onChange` with its index.
/// Elsewhere than macOS it renders an empty view.
#[component]
pub fn NativeTabs(props: NativeTabsProps, cx: Scope<NativeTabsEvent>) -> impl IntoElement {
    let view = native(KIT_TABS)
        .prop("items", move || strings(&props.items.get()))
        .prop("bodies", move || strings(&props.bodies.get()))
        .prop("selected", move || JsonValue::from(props.selected.get()))
        .on_native_event(move |event: &NativeEvent| {
            if let Some(index) = event.data["index"].as_u64()
                && index as f64 != props.selected.get_untracked()
            {
                cx.emit(NativeTabsEvent::Change(index as f64));
            }
        })
        .w_full();
    tall(
        reported(
            view,
            AccessibilityRole::Tablist,
            move || props.label.get(),
            plain,
        )
        .accessibility_value(move || chosen(&props.items.get(), Some(props.selected.get()))),
        150.0,
    )
}
