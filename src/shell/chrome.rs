//! Desktop chrome: the hidden system title bar, the sidebar's open state
//! and the application menu's installation (`nsh/desktop`'s `Window` and
//! `Menu`; the menu itself is `menus`). Everything here no-ops off the
//! desktops, so it is installed unconditionally.

use nsh_core::{
    desktop::TitleBarStyle,
    element::desktop::{
        current_window, on_reopen, quit, set_application_menu, title_bar as title_bar_insets,
    },
    prelude::*,
};

use crate::shell::menus;
use crate::store::{config, nav};
use crate::ui::desktop::set_title_bar;

/// The unified toolbar's height, as macOS draws one: the window controls
/// center in it, and the sidebar's top and each page's toolbar match it.
pub const TITLE_BAR: f32 = 52.0;

/// The sidebar toggle's keystroke. `mod` is Ctrl off the Apple platforms,
/// where `ctrl+mod+s` is invalid ("mod" twice) and fails the shell's mount.
pub fn sidebar_key() -> &'static str {
    sidebar_key_on(os())
}

/// [`sidebar_key`] for a given OS, so every one can be checked.
pub fn sidebar_key_on(os: nsh_core::platform::Os) -> &'static str {
    match os {
        nsh_core::platform::Os::MacOs | nsh_core::platform::Os::Ios => "ctrl+mod+s",
        _ => "ctrl+alt+s",
    }
}

/// Whether the desktop sidebar shows; the toolbar toggle and
/// [`sidebar_key`] flip it.
#[derive(Clone, Copy, PartialEq)]
pub struct SidebarOpen(pub bool);

impl Default for SidebarOpen {
    fn default() -> Self {
        Self(true)
    }
}

/// Whether the sidebar shows. Tracked.
pub fn sidebar_open() -> bool {
    global::<SidebarOpen>().get().0
}

/// Shows or hides the sidebar.
pub fn toggle_sidebar() {
    global::<SidebarOpen>().update(|open| open.0 = !open.0);
}

#[derive(Clone, Copy, PartialEq, Default)]
pub struct SidebarRail(pub bool);

pub fn sidebar_rail() -> bool {
    global::<SidebarRail>().get().0
}

pub fn toggle_rail() {
    let rail = global::<SidebarRail>();
    rail.update(|rail| rail.0 = !rail.0);
    let collapsed = rail.get_untracked().0;
    let mut stored = config::load();
    if stored.sidebar_collapsed != collapsed {
        stored.sidebar_collapsed = collapsed;
        let _ = config::save(&stored);
    }
}

pub fn restore_rail() {
    global::<SidebarRail>().set(SidebarRail(config::peek().sidebar_collapsed));
}

/// The window controls' lane on the toolbar's leading edge, for a toolbar
/// with no sidebar beside it. Tracked: full screen gives the lane back.
pub fn controls_inset() -> nsh_core::Points {
    title_bar_insets().left
}

/// The desktop shell's wiring: the hidden system title bar under the one
/// the shell draws, and the application menu. Undone when the desktop
/// shell goes (a window narrowed to the phone shell).
pub fn install() {
    let window = current_window();
    effect(move || {
        set_title_bar(&window, TitleBarStyle::Hidden, Some(px(TITLE_BAR)));
        let window = window.clone();
        cleanup(move || set_title_bar(&window, TitleBarStyle::Default, None));
    });
    // Tracked: the check marks and the dimmed tools follow what they read,
    // and a route change takes the menu back from a page that replaced it.
    effect(move || {
        nav::current();
        set_application_menu(Some(menus::menus()));
    });
}

/// Ends the app (the exit ask's command). Desktops only.
pub fn exit() {
    quit();
}

/// Brings the window back when the Dock or a second launch asks for the
/// app: on macOS its close button only hides it (`native::command_bar`).
pub fn show_on_reopen() {
    let window = current_window();
    on_reopen(move || {
        window.show();
        window.focus();
    });
}
