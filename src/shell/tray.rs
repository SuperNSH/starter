//! The tray icon and the system-wide shortcut on Windows and Linux
//! (`nsh/desktop`'s `Tray` and global shortcuts). macOS has both from
//! `native::command_bar` (the menu bar item and Option+Space), so this
//! stays off there; off desktops the calls do nothing.

use nsh_core::{
    element::desktop::{MenuItem, current_window, quit, register_global_shortcut, set_tray, tray},
    platform::Os,
    prelude::*,
};

// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use crate::pages;
use crate::routes::Route;
use crate::shell::palette;
use crate::store::hotkey::{self, HotkeyStatus};
use crate::store::{appearance, nav};

/// The keystroke that brings the app and its palette up from any app.
pub const HOTKEY: &str = "alt+space";

/// Whether this OS gets the tray from here.
pub fn applies_to(os: Os) -> bool {
    matches!(os, Os::Windows | Os::Linux)
}

/// Sets the tray icon, follows the palette and appearance in its menu, and
/// registers [`HOTKEY`].
pub fn install() {
    if !applies_to(os()) {
        return;
    }
    let window = current_window();
    let show = move || {
        window.show();
        window.focus();
    };
    let tray_show = show.clone();
    effect(move || {
        let show = tray_show.clone();
        let (current, is_dark) = (appearance::palette(), dark());
        set_tray(
            tray()
                .tooltip(t!("app.name").to_string())
                .menu(menu(current, is_dark, show.clone()))
                .on_click({
                    let show = show.clone();
                    move |_| show()
                }),
        );
    });
    // A held keystroke leaves the tray; the answer only feeds diagnostics.
    let answer = register_global_shortcut(HOTKEY, move || {
        show();
        palette::toggle();
    });
    spawn(async move {
        let status = if answer.await {
            HotkeyStatus::Registered
        } else {
            HotkeyStatus::Refused
        };
        hotkey::set_status(HOTKEY, status);
    });
}

/// The tray's menu: the window, the palette, every page, the look, quit.
fn menu(current: &str, is_dark: bool, show: impl Fn() + Clone + 'static) -> Vec<MenuItem> {
    let go = {
        let show = show.clone();
        move |route: Route| {
            let show = show.clone();
            MenuItem::new(route.title()).on_select(move || {
                show();
                nav::open(route);
            })
        }
    };
    vec![
        MenuItem::new("Show Window").on_select(show.clone()),
        MenuItem::new("Command Palette").on_select(move || {
            show();
            palette::toggle();
        }),
        MenuItem::separator(),
        MenuItem::submenu(
            "Go",
            pages::sidebar().iter().copied().map(go).collect::<Vec<_>>(),
        ),
        MenuItem::submenu(
            "Palette",
            appearance::PALETTES
                .iter()
                .map(|p| {
                    MenuItem::new(p.name)
                        .checked(p.key == current)
                        .on_select(move || appearance::set_palette(p.key))
                })
                .collect::<Vec<_>>(),
        ),
        MenuItem::new("Dark Appearance")
            .checked(is_dark)
            .on_select(appearance::toggle),
        MenuItem::separator(),
        MenuItem::new("Quit").on_select(quit),
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_windows_and_linux_take_the_tray_from_here() {
        assert!(applies_to(Os::Windows));
        assert!(applies_to(Os::Linux));
        assert!(!applies_to(Os::MacOs));
        assert!(!applies_to(Os::Ios));
        assert!(!applies_to(Os::Web));
    }
}
