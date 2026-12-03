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

pub const TITLE_BAR: f32 = 52.0;

pub fn sidebar_key() -> &'static str {
    sidebar_key_on(os())
}

pub fn sidebar_key_on(os: nsh_core::platform::Os) -> &'static str {
    match os {
        nsh_core::platform::Os::MacOs | nsh_core::platform::Os::Ios => "ctrl+mod+s",
        _ => "ctrl+alt+s",
    }
}

#[derive(Clone, Copy, PartialEq)]
pub struct SidebarOpen(pub bool);

impl Default for SidebarOpen {
    fn default() -> Self {
        Self(true)
    }
}

pub fn sidebar_open() -> bool {
    global::<SidebarOpen>().get().0
}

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

pub fn controls_inset() -> nsh_core::Points {
    title_bar_insets().left
}

pub fn install() {
    let window = current_window();
    effect(move || {
        set_title_bar(&window, TitleBarStyle::Hidden, Some(px(TITLE_BAR)));
        let window = window.clone();
        cleanup(move || set_title_bar(&window, TitleBarStyle::Default, None));
    });
    effect(move || {
        nav::current();
        set_application_menu(Some(menus::menus()));
    });
}

pub fn exit() {
    quit();
}

pub fn show_on_reopen() {
    let window = current_window();
    on_reopen(move || {
        window.show();
        window.focus();
    });
}
