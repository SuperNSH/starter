use nsh_base::theme;
use nsh_core::{JsonValue, color::Rgba, element::NativeEvent, prelude::*};

use crate::ui::button::{ButtonSize, ButtonVariant, button_with, choice_button};

pub const BUTTON: &str = "starter.native-button";
pub const SWITCH: &str = "starter.native-switch";
pub const SEGMENTED: &str = "starter.native-segmented";

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum NativeButtonStyle {
    Filled,
    Tinted,
    Gray,
    Plain,
    Glass,
}

impl NativeButtonStyle {
    pub fn key(self) -> &'static str {
        match self {
            NativeButtonStyle::Filled => "filled",
            NativeButtonStyle::Tinted => "tinted",
            NativeButtonStyle::Gray => "gray",
            NativeButtonStyle::Plain => "plain",
            NativeButtonStyle::Glass => "glass",
        }
    }

    fn variant(self) -> ButtonVariant {
        match self {
            NativeButtonStyle::Filled => ButtonVariant::Primary,
            NativeButtonStyle::Tinted | NativeButtonStyle::Gray => ButtonVariant::Secondary,
            NativeButtonStyle::Plain => ButtonVariant::Ghost,
            NativeButtonStyle::Glass => ButtonVariant::Outline,
        }
    }
}

pub fn is_native() -> bool {
    use nsh_core::platform::Os;
    (cfg!(target_os = "ios") && os() == Os::Ios) || (cfg!(target_os = "macos") && os() == Os::MacOs)
}

fn accent() -> JsonValue {
    let primary = theme().primary;
    let c = Rgba::from(if dark() { primary.dark } else { primary.light });
    JsonValue::from(vec![f64::from(c.r), f64::from(c.g), f64::from(c.b)])
}

pub fn native_button(
    title: &'static str,
    style: NativeButtonStyle,
    symbol: Option<&'static str>,
    on_press: impl Fn() + 'static,
) -> AnyElement {
    if !is_native() {
        return button_with(
            title,
            style.variant(),
            ButtonSize::Medium,
            false,
            None,
            on_press,
        )
        .into_element();
    }
    nsh_core::element::native(BUTTON)
        .prop("title", JsonValue::from(title))
        .prop("style", JsonValue::from(style.key()))
        .prop("symbol", symbol.map_or(JsonValue::Null, JsonValue::from))
        .prop("tint", accent)
        .on_native_event(move |e: &NativeEvent| {
            if &*e.name == "press" {
                on_press();
            }
        })
        .self_start()
        .into_element()
}

pub fn native_switch(label: &'static str, on: Signal<bool>) -> AnyElement {
    if !is_native() {
        return crate::ui::controls::switch_row(label, on).into_element();
    }
    view()
        .flex_row()
        .items_center()
        .justify_between()
        .gap_3()
        .child(crate::ui::text::body(label))
        .child(
            nsh_core::element::native(SWITCH)
                .prop("on", move || JsonValue::from(on.get()))
                .prop("tint", accent)
                .on_native_event(move |e: &NativeEvent| {
                    if &*e.name == "change" {
                        on.set(e.data["on"].as_bool().unwrap_or_default());
                    }
                }),
        )
        .into_element()
}

pub fn native_segmented(items: &'static [&'static str], selected: Signal<usize>) -> AnyElement {
    if !is_native() {
        return view()
            .flex_row()
            .flex_wrap()
            .gap_2()
            .children(items.iter().enumerate().map(|(at, item)| {
                choice_button(
                    *item,
                    item,
                    move || selected.get() == at,
                    false,
                    move || selected.set(at),
                )
            }))
            .into_element();
    }
    nsh_core::element::native(SEGMENTED)
        .prop("items", JsonValue::from(items.to_vec()))
        .prop("selected", move || JsonValue::from(selected.get()))
        .prop("tint", accent)
        .on_native_event(move |e: &NativeEvent| {
            if &*e.name == "change"
                && let Some(at) = e.data["index"].as_u64()
            {
                selected.set(at as usize);
            }
        })
        .self_start()
        .into_element()
}

#[cfg(any(target_os = "ios", target_os = "macos"))]
fn rgb(value: Option<&JsonValue>) -> Option<[f64; 3]> {
    let list = value?.as_array()?;
    Some([
        list.first()?.as_f64()?,
        list.get(1)?.as_f64()?,
        list.get(2)?.as_f64()?,
    ])
}

#[cfg(any(target_os = "ios", target_os = "macos"))]
#[derive(Clone, Copy, PartialEq)]
enum Kind {
    Button,
    Switch,
    Segmented,
}

#[cfg(any(target_os = "ios", target_os = "macos"))]
struct Props {
    title: String,
    style: String,
    symbol: Option<String>,
    tint: Option<[f64; 3]>,
    items: Vec<String>,
    selected: isize,
}

#[cfg(any(target_os = "ios", target_os = "macos"))]
impl Default for Props {
    fn default() -> Self {
        Props {
            title: String::new(),
            style: String::new(),
            symbol: None,
            tint: None,
            items: Vec::new(),
            selected: -1,
        }
    }
}

#[cfg(any(target_os = "ios", target_os = "macos"))]
impl Props {
    fn take(&mut self, name: &str, value: Option<&JsonValue>) -> bool {
        let text = || value.and_then(JsonValue::as_str).map(str::to_owned);
        match name {
            "title" => self.title = text().unwrap_or_default(),
            "style" => self.style = text().unwrap_or_default(),
            "symbol" => self.symbol = text(),
            "tint" => self.tint = rgb(value),
            "selected" => self.selected = value.and_then(JsonValue::as_i64).unwrap_or(-1) as isize,
            "items" => {
                self.items = value
                    .and_then(JsonValue::as_array)
                    .map(|items| {
                        items
                            .iter()
                            .filter_map(|i| i.as_str().map(str::to_owned))
                            .collect()
                    })
                    .unwrap_or_default();
            }
            _ => return false,
        }
        true
    }
}

#[cfg(target_os = "ios")]
pub use ios::register as register_ios;

#[cfg(target_os = "macos")]
pub use macos::register as register_macos;

#[cfg(target_os = "ios")]
mod ios;

#[cfg(target_os = "macos")]
mod macos;
