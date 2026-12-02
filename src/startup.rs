//! Everything that runs once at launch, in order. `App` calls [`install`]
//! from its window's content, so each piece lives as long as the window.

use nsh_core::prelude::*;

use crate::{
    services::logging,
    shell::{back, chrome, commands, deep_link, menus, palette, shutdown, tray},
    store::{appearance, config, event_bus, lifecycle, nav, session, undo, update},
};

/// Wires the app. To add something that must run at launch, add it here.
pub fn install() {
    // 1. Keyboard shortcuts. One owner per keystroke: the menus and the
    //    palette show these and bind none of their own.
    on_key("mod+k", move |_| palette::toggle());
    on_key("mod+z", move |_| undo::undo());
    on_key("mod+shift+z", move |_| undo::redo());
    on_key("mod+y", move |_| undo::redo());
    on_key(chrome::sidebar_key(), move |_| chrome::toggle_sidebar());
    for (n, route) in menus::numbered_pages() {
        on_key(&menus::page_key(n), move |_| nav::open(route));
    }

    // The palette's and the menus' commands run under the window's owner.
    commands::install();

    // 2. The back order: modals first, then pushed pages, then the exit ask.
    back::install();

    chrome::restore_rail();

    shutdown::install();

    // 3. The window comes back when the Dock asks for it.
    chrome::show_on_reopen();

    // 4. The lifecycle phase the status bar shows.
    lifecycle::watch();

    // 5. Deep links: the one the app was launched with, then every later one.
    deep_link::open_pending();
    nav::restore_last_route(deep_link::has_pending());
    deep_link::listen();
    deep_link::listen_second_instances();

    // 6. Config saves leave a line in the log.
    event_bus::subscribe(event_bus::TOPIC_CONFIG_SAVED, |event| {
        let name = config::load().display_name;
        let who = if name.is_empty() {
            "(unnamed)"
        } else {
            name.as_str()
        };
        logging::log_info(&format!("config saved ({}) for {who}", event.payload));
    });

    // 7. The palette the user picked last time.
    appearance::restore();

    // 8. The session kept in the secret store.
    session::restore();

    // 9. The tray icon and Alt+Space on Windows and Linux (macOS: `native::command_bar`).
    tray::install();

    // 10. At most one update check a day, when nsh.json names a feed.
    update::check_at_launch();

    // 11. Crash reports from earlier runs go to the configured endpoint, if any.
    crate::store::crash::upload_at_launch();
}
