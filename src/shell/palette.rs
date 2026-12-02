//! The command palette: a searchable command list in a dialog, opened with
//! Cmd/Ctrl+K. Destinations first (the palette highlights its first row),
//! then the shell's commands (`commands`), each row with its subtitle or,
//! when it cannot run now, why. One owner per keystroke: the entries show
//! keymap bindings without binding them again.

use std::collections::HashMap;
use std::rc::Rc;

use nsh_base::{Command, CommandApi, CommandEntry, CommandItem, command, dialog, theme};
use nsh_core::{element::AnyElement, prelude::*};

// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use crate::{
    pages,
    routes::Route,
    shell::commands,
    store::{locale, nav},
};

/// The palette is up.
#[derive(Default, Clone, PartialEq)]
pub struct Open(pub bool);

fn open_state() -> Signal<Open> {
    global::<Open>()
}

/// Shows or hides the palette (the shortcut, the header's button).
pub fn toggle() {
    // macOS: the command bar, a window of its own (`command_bar`).
    if crate::shell::command_bar::available() {
        crate::shell::command_bar::open();
        return;
    }
    open_state().update(|open| open.0 = !open.0);
}

fn close() {
    open_state().set(Open(false));
}

/// Runs the command `id` names and closes the palette. A destination's id
/// is its page's key; the rest are `commands::run`'s.
pub(crate) fn dispatch(id: &str) {
    if let Some(route) = pages::sidebar()
        .iter()
        .copied()
        .find(|r| r.page().key == id)
    {
        nav::open(route);
    } else {
        commands::run(id);
    }
    close();
}

/// Every command the palette lists, with the line under each row: its
/// subtitle, or why it cannot run now.
pub fn items() -> (Vec<CommandItem>, HashMap<String, String>) {
    let go_to = t!("shell.palette.go_to").to_string();
    let mut items: Vec<CommandItem> = pages::sidebar()
        .iter()
        .filter(|route| **route != Route::Home)
        .map(|route| {
            CommandItem::new(
                route.page().key,
                locale::page_title(route.page().key, route.page().title),
            )
            .group(go_to.clone())
        })
        .collect();
    let mut notes = HashMap::new();
    for command in commands::actions() {
        let mut item = CommandItem::new(command.id.clone(), command.title.clone())
            .group(command.group.clone())
            .disabled(!command.enabled())
            .checked(command.checked);
        if let Some(keys) = command.shortcut {
            item = item.shortcut(keys);
        }
        if let Some(note) = command.reason.or(command.subtitle) {
            item = item.keywords([note.clone()]);
            notes.insert(command.id, note);
        }
        items.push(item);
    }
    (items, notes)
}

/// The palette over everything, while it is open. Escape and back close it
/// as the modal's own (the list owns the query's Escape); either way the
/// dialog reports `on_cancel`.
pub fn palette_dialog() -> AnyElement {
    let open = open_state();
    when(
        move || open.with(|open| open.0),
        || {
            // Wrapper gap: ui::dialog_of lays out a full page, so a
            // floating card over a scrim keeps nsh_base::dialog here.
            dialog()
                .close_on_escape(false)
                .on_cancel(close)
                .flex_1()
                .flex_col()
                .items_center()
                .px_4()
                .bg(move || theme().foreground.opacity(0.25))
                .child(
                    view()
                        .w_full()
                        .test_id("palette-card")
                        // Fits a phone: the dialog keeps a gutter either side.
                        .max_w(px(560.0))
                        .max_h(px(420.0))
                        .flex_col()
                        .overflow_hidden()
                        .rounded_lg()
                        .border_1()
                        .border_color(move || theme().border.opacity(0.5))
                        // Liquid Glass where the system has it (iOS 26);
                        // elsewhere a heavy blur of the page behind a
                        // translucent fill (Windows, Linux, Android, web).
                        .glass_effect(nsh_core::GlassEffect::Clear)
                        .backdrop_blur(px(40.0))
                        .bg(move || theme().popover.opacity(0.6))
                        .shadow_lg()
                        .child(list()),
                )
                .into_element()
        },
    )
    .into_element()
}

/// The searchable list: `ui::command`'s look, with a second line per row
/// for the note `items` gives it.
fn list() -> impl IntoElement {
    let (items, notes) = untracked(items);
    let notes = Rc::new(notes);
    let api = component_ref::<Command>();
    let typed = signal(0u32);
    command()
        .component_ref(&api)
        .on_query_change(move |_: &SharedString| typed.update(|n| *n += 1))
        .footer(footer(api, typed))
        .items(items)
        .searchable(true)
        .filterable(true)
        .auto_focus(true)
        .separator(true)
        .accessibility_label("Command palette")
        .placeholder(SharedString::from(
            t!("shell.palette.placeholder").to_string(),
        ))
        .search_bar_style(|s| s.p_2().border_b_1().border_color(move || theme().border))
        .search_style(|s| {
            s.h(px(36.0))
                .px_3()
                .text_sm()
                .text_color(move || theme().popover_foreground)
        })
        .list_style(|s| s.p_1().gap(px(2.0)))
        .item_class(
            "rounded-md px-2 py-1.5 text-sm focus:bg-accent selected:font-medium disabled:opacity-50",
        )
        .group_style(|s| {
            s.pt_2()
                .text_xs()
                .font_weight(FontWeight::MEDIUM)
                .text_color(move || theme().muted_foreground)
        })
        .separator_style(|s| s.h(px(1.0)).my_1().bg(move || theme().border))
        .render_item(move |entry: &CommandEntry| {
            let note = notes.get(entry.id.as_ref()).cloned();
            let mark = if entry.checked { "✓ " } else { "" };
            view()
                .px_2()
                .py_1p5()
                .flex_row()
                .items_center()
                .gap_2()
                .child(
                    view()
                        .flex_1()
                        .flex_col()
                        .child(
                            text(format!("{mark}{}", entry.label))
                                .text_sm()
                                .text_color(move || theme().popover_foreground),
                        )
                        .children(note.map(|note| {
                            text(note)
                                .text_xs()
                                .number_of_lines(1)
                                .text_color(move || theme().muted_foreground)
                        })),
                )
                .children(entry.shortcut_label.clone().map(|keys| {
                    text(keys)
                        .text_xs()
                        .text_color(move || theme().muted_foreground)
                }))
        })
        .on_select(move |id: &SharedString| dispatch(id))
}

fn footer(api: ComponentRef<Command>, typed: Signal<u32>) -> impl IntoElement {
    view()
        .flex_row()
        .items_center()
        .justify_between()
        .px_3()
        .py_1p5()
        .border_t_1()
        .border_color(move || theme().border)
        .child(
            text(move || {
                typed.get();
                locale::app_locale();
                let count = api.api::<CommandApi>().map_or(0, |api| api.matched_count());
                t!("shell.palette.count", count = count).to_string()
            })
            .test_id("palette-count")
            .text_xs()
            .text_color(move || theme().muted_foreground),
        )
        .child(
            text(locale::text("shell.palette.hints"))
                .text_xs()
                .text_color(move || theme().muted_foreground),
        )
}
