//! The shell's side of the macOS command bar (`native::command_bar`): the
//! commands it lists, built from the page records and `commands`, and the
//! hidden bridge element that hands them over and runs the one chosen
//! through the palette. Elsewhere the in-app palette stays.

use nsh_core::{JsonValue, element::NativeEvent, prelude::*};

// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use crate::native::command_bar::BRIDGE;
use crate::pages;
use crate::shell::{commands as shell_commands, palette};
use crate::store::locale;

/// The command bar replaces the in-app palette here.
pub fn available() -> bool {
    cfg!(target_os = "macos") && os() == nsh_core::platform::Os::MacOs
}

/// How many times the app asked for the bar: the bridge opens it on each
/// new value.
#[derive(Default, Clone, PartialEq)]
struct Requests(u64);

/// Opens the bar (Cmd+K, the header's button).
pub fn open() {
    global::<Requests>().update(|r| r.0 += 1);
}

/// One command the bar lists.
struct Command {
    id: String,
    title: String,
    group: String,
    symbol: &'static str,
    shortcut: String,
    /// Brings the main window forward first (a destination).
    front: bool,
}

/// The destinations, then the shell's commands that can run now (the bar
/// draws no disabled rows). Tracked.
fn commands() -> Vec<Command> {
    let go_to = t!("shell.palette.go_to").to_string();
    let mut list: Vec<Command> = pages::sidebar()
        .iter()
        .map(|route| route.page())
        .map(|page| Command {
            id: page.key.to_owned(),
            title: locale::page_title(page.key, page.title).to_owned(),
            group: go_to.clone(),
            symbol: page.symbol,
            shortcut: String::new(),
            front: true,
        })
        .collect();
    list.extend(
        shell_commands::actions()
            .into_iter()
            .filter(shell_commands::Command::enabled)
            .map(|c| Command {
                shortcut: c.shortcut.map(key_label).unwrap_or_default(),
                id: c.id,
                title: c.title,
                group: c.group,
                symbol: c.symbol,
                front: false,
            }),
    );
    list
}

fn commands_json() -> JsonValue {
    JsonValue::from(
        commands()
            .into_iter()
            .map(|c| {
                serde_json::json!({
                    "id": c.id,
                    "title": c.title,
                    "group": c.group,
                    "symbol": c.symbol,
                    "shortcut": c.shortcut,
                    "front": c.front,
                })
            })
            .collect::<Vec<_>>(),
    )
}

/// The hidden element joining the shell to the bar; nothing elsewhere.
pub fn bridge() -> AnyElement {
    if !available() {
        return view().into_element();
    }
    let requests = global::<Requests>();
    nsh_core::element::native(BRIDGE)
        .prop("items", commands_json)
        .prop("open", move || JsonValue::from(requests.get().0))
        .on_native_event(move |e: &NativeEvent| {
            if &*e.name == "run"
                && let Some(id) = e.data["id"].as_str()
            {
                palette::dispatch(id);
            }
        })
        .absolute()
        .w(px(0.0))
        .h(px(0.0))
        .into_element()
}
