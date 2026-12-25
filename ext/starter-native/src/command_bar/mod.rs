//! `CommandBar`: the macOS panel the person opens with ⌥Space or from the
//! status item, listing the app's pages and actions.

use nsh_core::{Color, JsonValue, prelude::*};

use crate::json::{number, tint_json};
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
    /// The SVG markup of its row's icon.
    pub icon: String,
    /// The shortcut shown at the end of its row (`"⌘K"`); empty for none.
    pub shortcut: String,
    /// Bring the app's window to the front before running it (a page).
    pub front: bool,
}

/// The fonts, colours and search icon of the panel; colours are hex.
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct CommandBarLook {
    /// The family of the field, rows, hints and footer.
    pub font: String,
    /// The family of the shortcuts.
    pub mono: String,
    /// The colour of the typed text and the row titles.
    pub ink: String,
    /// The colour of the placeholder, icons, hints and footer.
    pub muted: String,
    /// The fill behind the selected row.
    pub highlight: String,
    /// The fill behind a shortcut.
    pub keycap: String,
    /// The colour of the rules and the panel's edge.
    pub line: String,
    /// The SVG markup of the search field's icon.
    pub search_icon: String,
    /// The SVG markup of the app's mark, for the menu bar.
    pub mark: String,
}

/// The sizes of the panel, in points.
#[derive(Debug, Clone, Default, PartialEq, JsObject)]
pub struct CommandBarMetrics {
    /// The panel's width.
    pub width: f64,
    /// The panel's height.
    pub height: f64,
    /// The panel's corner radius.
    pub corner: f64,
    /// A row's corner radius.
    pub row_corner: f64,
    /// A shortcut's corner radius.
    pub chip_corner: f64,
    /// A row's height.
    pub row: f64,
    /// The space between a row's parts.
    pub row_gap: f64,
    /// The space between a row's ends and its parts.
    pub row_side: f64,
    /// The space around the list.
    pub list_padding: f64,
    /// The space between two rows.
    pub list_gap: f64,
    /// The side of a row's icon.
    pub icon: f64,
    /// The side of the search field's icon.
    pub search_icon: f64,
    /// The space between the panel's sides and the search field.
    pub search_side: f64,
    /// The space above and below the search field.
    pub search_block: f64,
    /// The search field's height.
    pub search_height: f64,
    /// The search field's own side padding.
    pub search_inset: f64,
    /// A shortcut's side padding.
    pub chip_side: f64,
    /// A shortcut's padding above and below.
    pub chip_block: f64,
    /// The footer's height.
    pub footer: f64,
    /// The footer's side padding.
    pub footer_side: f64,
    /// The thickness of the rules and the panel's edge.
    pub line: f64,
    /// The type size of the field and the row titles.
    pub body: f64,
    /// The type size of the hints and the footer.
    pub caption: f64,
}

/// Every word of the panel and of the status item's menu, translated.
#[derive(Debug, Clone, Default, PartialEq, Eq, JsObject)]
pub struct CommandBarWords {
    /// The app's name, the status item's tooltip.
    pub name: String,
    /// The search field's placeholder.
    pub placeholder: String,
    /// The menu entry that opens the bar.
    pub open: String,
    /// The menu entry that brings the window forward.
    pub show: String,
    /// The menu entry that quits.
    pub quit: String,
    /// The footer's keys.
    pub hints: String,
    /// The footer's shortcut note.
    pub anywhere: String,
    /// The list when nothing matches.
    pub empty: String,
}

/// What the command bar's panel is made of.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, PropEnum)]
pub enum CommandBarGround {
    /// Liquid Glass tinted with `fill`; `Frost` before macOS 26.
    Glass,
    /// The windows behind it blurred, under `fill`.
    Frost,
    /// `fill` alone.
    #[default]
    Plain,
}

/// The props of [`CommandBar`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct CommandBarProps {
    /// The pages and actions the bar lists, in order.
    pub items: Prop<Vec<CommandItem>>,
    /// How many times the app asked to open the bar: each increase opens
    /// it.
    pub open: Prop<f64>,
    /// What the panel is made of.
    #[prop(default)]
    pub ground: Prop<CommandBarGround>,
    /// The panel's colour.
    pub fill: Prop<Option<Color>>,
    /// How opaque `fill` is, 0 to 1.
    pub fill_alpha: Prop<f64>,
    /// The panel's fonts, colours and search icon.
    pub look: Prop<CommandBarLook>,
    /// The panel's sizes.
    pub metrics: Prop<CommandBarMetrics>,
    /// The panel's and the menu's words.
    pub words: Prop<CommandBarWords>,
}

/// The events of a [`CommandBar`].
#[derive(Debug, Clone, PartialEq, Event)]
pub enum CommandBarEvent {
    /// An entry was chosen: its `id`.
    Run { id: String },
}

/// The command bar: a floating panel over every window, opened with ⌥Space,
/// by the status item's menu or by each increase of `open`, listing `items`
/// with their icon, title and shortcut (or group), filtered as the person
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
                            "icon": item.icon,
                            "shortcut": item.shortcut,
                            "front": item.front,
                        })
                    })
                    .collect::<Vec<_>>(),
            )
        })
        .prop("look", move || look_json(&props.look.get()))
        .prop("metrics", move || metrics_json(&props.metrics.get()))
        .prop("words", move || words_json(&props.words.get()))
        .prop("open", move || JsonValue::from(props.open.get() as u64))
        .prop("ground", move || {
            JsonValue::from(match props.ground.get() {
                CommandBarGround::Glass => "glass",
                CommandBarGround::Frost => "frost",
                CommandBarGround::Plain => "plain",
            })
        })
        .prop("fill", move || tint_json(props.fill.get()))
        .prop("fillAlpha", move || number(props.fill_alpha.get()))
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
fn look_json(look: &CommandBarLook) -> JsonValue {
    serde_json::json!({
        "font": look.font,
        "mono": look.mono,
        "ink": look.ink,
        "muted": look.muted,
        "highlight": look.highlight,
        "keycap": look.keycap,
        "line": look.line,
        "searchIcon": look.search_icon,
        "mark": look.mark,
    })
}

fn metrics_json(m: &CommandBarMetrics) -> JsonValue {
    serde_json::json!({
        "width": m.width,
        "height": m.height,
        "corner": m.corner,
        "rowCorner": m.row_corner,
        "chipCorner": m.chip_corner,
        "row": m.row,
        "rowGap": m.row_gap,
        "rowSide": m.row_side,
        "listPadding": m.list_padding,
        "listGap": m.list_gap,
        "icon": m.icon,
        "searchIcon": m.search_icon,
        "searchSide": m.search_side,
        "searchBlock": m.search_block,
        "searchHeight": m.search_height,
        "searchInset": m.search_inset,
        "chipSide": m.chip_side,
        "chipBlock": m.chip_block,
        "footer": m.footer,
        "footerSide": m.footer_side,
        "line": m.line,
        "body": m.body,
        "caption": m.caption,
    })
}

fn words_json(words: &CommandBarWords) -> JsonValue {
    serde_json::json!({
        "name": words.name,
        "placeholder": words.placeholder,
        "open": words.open,
        "show": words.show,
        "quit": words.quit,
        "hints": words.hints,
        "anywhere": words.anywhere,
        "empty": words.empty,
    })
}
