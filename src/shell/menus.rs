//! The application menu (`nsh/desktop`'s `Menu`): the app's commands, the
//! text-editing roles, the view, every page with its Cmd+1..9, the
//! language, the theme, the tools and the window. One owner per keystroke:
//! the app's shortcuts are keymap bindings (`startup::install`), so its
//! items show them in their labels and carry no `shortcut`.

use nsh_core::{desktop::MenuRole, element::desktop::MenuItem, prelude::*};

// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use crate::{
    pages,
    routes::Route,
    shell::{chrome, commands, palette},
    store::{appearance, locale, nav, undo},
};

/// The pages Cmd+1..9 open: the sidebar's first nine.
pub fn numbered_pages() -> impl Iterator<Item = (usize, Route)> {
    pages::sidebar()
        .iter()
        .copied()
        .take(9)
        .enumerate()
        .map(|(at, route)| (at + 1, route))
}

/// The keystroke that opens the `n`th sidebar page.
pub fn page_key(n: usize) -> String {
    format!("mod+{n}")
}

/// The language the app shows, its code as `locale::CHOICES` writes it.
fn current_locale() -> String {
    let code = locale::app_locale();
    if code.is_empty() { "en".into() } else { code }
}

/// The whole menu bar. Tracked: the appearance, the palette, the language
/// and what the commands read, so the check marks follow.
pub fn menus() -> Vec<MenuItem> {
    let is_dark = dark();
    let language = current_locale();
    let theme = appearance::palette();
    vec![
        MenuItem::submenu(
            t!("app.name"),
            [
                MenuItem::role(MenuRole::About),
                MenuItem::separator(),
                MenuItem::new(format!("Command Palette  {}", key_label("mod+k")))
                    .on_select(palette::toggle),
                MenuItem::new(format!("Undo  {}", key_label("mod+z"))).on_select(undo::undo),
                MenuItem::new(format!("Redo  {}", key_label("mod+shift+z"))).on_select(undo::redo),
                MenuItem::separator(),
                MenuItem::new("Toggle Appearance")
                    .checked(is_dark)
                    .on_select(appearance::toggle),
                MenuItem::separator(),
                MenuItem::role(MenuRole::Quit),
            ],
        ),
        MenuItem::submenu(
            t!("shell.menu.edit"),
            [
                MenuItem::role(MenuRole::Undo),
                MenuItem::role(MenuRole::Redo),
                MenuItem::separator(),
                MenuItem::role(MenuRole::Cut),
                MenuItem::role(MenuRole::Copy),
                MenuItem::role(MenuRole::Paste),
                MenuItem::separator(),
                MenuItem::role(MenuRole::SelectAll),
            ],
        ),
        MenuItem::submenu(
            t!("shell.menu.view"),
            [
                MenuItem::new(format!(
                    "Toggle Sidebar  {}",
                    key_label(chrome::sidebar_key())
                ))
                .on_select(chrome::toggle_sidebar),
                MenuItem::separator(),
                MenuItem::submenu(
                    t!("shell.menu.language"),
                    locale::CHOICES.iter().map(|&(code, name)| {
                        MenuItem::new(name)
                            .checked(code == language)
                            .on_select(move || locale::set_app_locale(code))
                    }),
                ),
                MenuItem::submenu(
                    t!("shell.menu.theme"),
                    appearance::PALETTES.iter().map(|p| {
                        MenuItem::new(p.name)
                            .checked(p.key == theme)
                            .on_select(move || appearance::set_palette(p.key))
                    }),
                ),
            ],
        ),
        MenuItem::submenu(t!("shell.menu.go"), go_items()),
        MenuItem::submenu(t!("shell.menu.tools"), tool_items()),
        MenuItem::submenu(
            t!("shell.menu.window"),
            [
                MenuItem::role(MenuRole::Minimize),
                MenuItem::role(MenuRole::Zoom),
                MenuItem::role(MenuRole::ToggleFullScreen),
                MenuItem::separator(),
                MenuItem::new(t!("shell.menu.diagnostics"))
                    .on_select(|| nav::open(Route::Diagnostics)),
            ],
        ),
    ]
}

/// Every page, the first nine with the keystroke that opens them.
fn go_items() -> Vec<MenuItem> {
    let numbered: Vec<(usize, Route)> = numbered_pages().collect();
    pages::sidebar()
        .iter()
        .copied()
        .map(|route| {
            let label = match numbered.iter().find(|(_, r)| *r == route) {
                Some((n, _)) => format!("{}  {}", route.title(), key_label(&page_key(*n))),
                None => route.title().to_string(),
            };
            MenuItem::new(label).on_select(move || nav::open(route))
        })
        .collect()
}

/// The palette's actions the other menus do not hold already.
const NOT_TOOLS: [&str; 4] = ["action:undo", "action:redo", "action:light", "action:dark"];

/// The palette's tools, dimmed while they cannot run.
fn tool_items() -> Vec<MenuItem> {
    commands::actions()
        .into_iter()
        .filter(|c| c.id.starts_with("action:") && !NOT_TOOLS.contains(&c.id.as_str()))
        .map(|c| {
            let id = c.id.clone();
            MenuItem::new(c.title)
                .disabled(c.reason.is_some())
                .on_select(move || commands::run(&id))
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_numbered_pages_are_the_first_nine() {
        let numbered: Vec<(usize, Route)> = numbered_pages().collect();
        assert_eq!(numbered.len(), pages::sidebar().len().min(9));
        assert_eq!(numbered[0], (1, pages::sidebar()[0]));
        assert_eq!(page_key(9), "mod+9");
    }
}
