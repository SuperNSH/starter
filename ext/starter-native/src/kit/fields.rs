//! The kit's text fields.

use nsh_core::{AccessibilityRole, Color, JsonValue, element::NativeView, prelude::*};

use crate::access::{plain, reported, tall, text_value};
use crate::json::tint_json;
use crate::native::{KIT_SEARCH, KIT_TEXT};

/// The props of [`NativeTextField`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeTextFieldProps {
    /// The text, which the app owns and passes back from `onChange`.
    pub value: Prop<SharedString>,
    /// Shown while it is empty.
    pub placeholder: Prop<SharedString>,
    /// The colour of the caret and selection, as a CSS colour; the
    /// system's own when left out.
    pub tint: Prop<Option<Color>>,
    /// What screen readers call the field.
    pub label: Prop<Option<SharedString>>,
}

/// The events of a [`NativeTextField`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeTextFieldEvent {
    /// The text changed (as it is typed): the field's text.
    #[args(text)]
    Change(SharedString),
}

/// A `UITextField`, `NSTextField` or Android `EditText` showing `value`
/// with `placeholder`; each edit reports `onChange` with the text, which
/// the app passes back. It fills its row's width. Elsewhere than iOS, macOS
/// and Android it renders an empty view.
#[component]
pub fn NativeTextField(
    props: NativeTextFieldProps,
    cx: Scope<NativeTextFieldEvent>,
) -> impl IntoElement {
    text_field(
        KIT_TEXT,
        AccessibilityRole::Textbox,
        (props.value, props.placeholder, props.tint, props.label),
        cx,
        NativeTextFieldEvent::Change,
    )
    .w_full()
}

/// The props of [`NativeSearchField`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NativeSearchFieldProps {
    /// The query, which the app owns and passes back from `onChange`.
    pub value: Prop<SharedString>,
    /// Shown while it is empty.
    pub placeholder: Prop<SharedString>,
    /// The colour of the caret and selection, as a CSS colour; the
    /// system's own when left out.
    pub tint: Prop<Option<Color>>,
    /// What screen readers call the field.
    pub label: Prop<Option<SharedString>>,
}

/// The events of a [`NativeSearchField`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum NativeSearchFieldEvent {
    /// The query changed (as it is typed): the field's text.
    #[args(text)]
    Change(SharedString),
}

/// A `UISearchTextField`, `NSSearchField` or Android `EditText` showing
/// `value` with `placeholder`; each edit reports `onChange` with the text,
/// which the app passes back. It fills its row's width. Elsewhere than iOS,
/// macOS and Android it renders an empty view.
#[component]
pub fn NativeSearchField(
    props: NativeSearchFieldProps,
    cx: Scope<NativeSearchFieldEvent>,
) -> impl IntoElement {
    text_field(
        KIT_SEARCH,
        AccessibilityRole::Search,
        (props.value, props.placeholder, props.tint, props.label),
        cx,
        NativeSearchFieldEvent::Change,
    )
    .w_full()
}

/// The text, placeholder, tint and name of a text field.
type FieldParts = (
    Prop<SharedString>,
    Prop<SharedString>,
    Prop<Option<Color>>,
    Prop<Option<SharedString>>,
);

/// The one text field behind both: its props, its role, and each edit as
/// `change` of the field's text.
fn text_field<E: Event>(
    name: &str,
    role: AccessibilityRole,
    parts: FieldParts,
    cx: Scope<E>,
    change: fn(SharedString) -> E,
) -> NativeView {
    let (text, placeholder, tint, label) = parts;
    let view = native(name)
        .prop("placeholder", move || {
            JsonValue::from(placeholder.get().to_string())
        })
        .prop("text", move || JsonValue::from(text.get().to_string()))
        .prop("tint", move || tint_json(tint.get()))
        .prop("dark", move || JsonValue::from(dark()))
        .on_native_event(move |event: &NativeEvent| {
            if let Some(typed) = event.data["text"].as_str() {
                cx.emit(change(typed.to_owned().into()));
            }
        });
    let height = if cfg!(target_os = "ios") { 34.0 } else { 22.0 };
    tall(
        reported(view, role, move || label.get(), plain)
            .accessibility_value(move || Some(text_value(&text.get()))),
        height,
    )
}
