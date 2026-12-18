//! `CommandBar`: the macOS panel the person opens with ⌥Space or from the
//! status item, listing the app's pages and actions.

use nsh_core::{JsonValue, prelude::*};

use crate::native::COMMAND_BAR;

/// Ranks the entries against what was typed (the macOS panel's list).
#[cfg(any(target_os = "macos", test))]
pub(crate) mod rank;

/// The shortcut that opens the bar from anywhere.
pub const HOTKEY_LABEL: &str = "⌥Space";

/// One entry of the command bar's list.
#[derive(Debug, Clone, PartialEq, Eq, JsObject)]
pub struct CommandItem {
    /// What `onRun` reports for the entry.
    pub id: String,
    /// Its title.
    pub title: String,
    /// Its group, shown as the hint when it has no shortcut.
    pub group: String,
    /// The SF Symbol of its row.
    pub symbol: String,
    /// The shortcut shown at the end of its row (`"⌘K"`); empty for none.
    pub shortcut: String,
    /// Bring the app's window to the front before running it (a page).
    pub front: bool,
}

/// The props of [`CommandBar`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct CommandBarProps {
    /// The pages and actions the bar lists, in order.
    pub items: Prop<Vec<CommandItem>>,
    /// How many times the app asked to open the bar: each increase opens
    /// it.
    pub open: Prop<f64>,
}

/// The events of a [`CommandBar`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum CommandBarEvent {
    /// An entry was chosen: its `id`.
    Run { id: String },
}

/// The command bar: a floating panel over every window, opened with ⌥Space,
/// by the status item's menu or by each increase of `open`, listing `items`
/// with their symbol, title and shortcut (or group), filtered as the person
/// types; ↵ runs the chosen entry, reporting `onRun` with its `id`. While
/// it is mounted the window's close button hides the window instead of
/// closing it, so the bar stays reachable from the status item. It draws
/// nothing of its own. Elsewhere than macOS it renders an empty view.
#[component]
pub fn CommandBar(props: CommandBarProps, cx: Scope<CommandBarEvent>) -> impl IntoElement {
    native(COMMAND_BAR)
        .prop("items", move || {
            JsonValue::from(
                props
                    .items
                    .get()
                    .iter()
                    .map(|item| {
                        serde_json::json!({
                            "id": item.id,
                            "title": item.title,
                            "group": item.group,
                            "symbol": item.symbol,
                            "shortcut": item.shortcut,
                            "front": item.front,
                        })
                    })
                    .collect::<Vec<_>>(),
            )
        })
        .prop("open", move || JsonValue::from(props.open.get() as u64))
        .on_native_event(move |event: &NativeEvent| {
            if &*event.name == "run"
                && let Some(id) = event.data["id"].as_str()
            {
                cx.emit(CommandBarEvent::Run { id: id.to_owned() });
            }
        })
        .absolute()
        .w(px(0.0))
        .h(px(0.0))
}
