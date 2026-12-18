use nsh_core::prelude::*;

use crate::{
    services::logging,
    shell::{back, chrome, commands, deep_link, menus, palette, shutdown, tray},
    store::{appearance, config, event_bus, lifecycle, nav, session, undo, update},
    ui::glass,
};

pub fn install() {
    on_key("mod+k", move |_| palette::toggle());
    on_key("mod+z", move |_| undo::undo());
    on_key("mod+shift+z", move |_| undo::redo());
    on_key("mod+y", move |_| undo::redo());
    on_key(chrome::sidebar_key(), move |_| chrome::toggle_sidebar());
    for (n, route) in menus::numbered_pages() {
        on_key(&menus::page_key(n), move |_| nav::open(route));
    }

    commands::install();

    back::install();

    chrome::restore_rail();

    shutdown::install();

    chrome::show_on_reopen();

    lifecycle::watch();

    deep_link::open_pending();
    nav::restore_last_route(deep_link::has_pending());
    deep_link::listen();
    deep_link::listen_second_instances();

    event_bus::subscribe(event_bus::TOPIC_CONFIG_SAVED, |event| {
        let name = config::load().display_name;
        let who = if name.is_empty() {
            "(unnamed)"
        } else {
            name.as_str()
        };
        logging::log_info(&format!("config saved ({}) for {who}", event.payload));
    });

    effect(move || glass::set(appearance::glass_on()));

    appearance::restore();

    session::restore();

    tray::install();

    update::check_at_launch();

    crate::store::crash::upload_at_launch();
}
