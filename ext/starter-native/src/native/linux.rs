use std::sync::{Once, OnceLock};

use gtk::{gio, glib, prelude::ObjectExt};
use nsh_platform_linux::gtk4 as gtk;

const WINDOW_STYLE: &str = "
window.nsh-transparent .nsh-light, window.nsh-transparent .nsh-dark { background: none; }
window.nsh-transparent.csd:not(.maximized):not(.fullscreen):not(.tiled) { border-radius: 12px; }
";
const WINDOW_BLUR: &str = "window.nsh-transparent { backdrop-filter: blur(24px); }";

pub(crate) fn install_window_style() {
    static INSTALLED: Once = Once::new();
    let Some(display) = gtk::gdk::Display::default() else {
        return;
    };
    INSTALLED.call_once(|| {
        let provider = gtk::CssProvider::new();
        // why: GTK 4.24 forwards backdrop blur to Wayland compositors that advertise ext-background-effect-v1.
        if gtk::check_version(4, 24, 0).is_none() && display.type_().name() == "GdkWaylandDisplay" {
            provider.load_from_string(&[WINDOW_STYLE, WINDOW_BLUR].concat());
        } else {
            provider.load_from_string(WINDOW_STYLE);
        }
        // why: nsh 0.10.1 installs an opaque menu background on both roots at application priority.
        gtk::style_context_add_provider_for_display(
            &display,
            &provider,
            gtk::STYLE_PROVIDER_PRIORITY_APPLICATION + 1,
        );
    });
}

const FIRST_GNOME_WITH_BLUR: u32 = 51;
const SHELL_REPLY_MS: i32 = 300;

fn ask_shell(
    path: &str,
    interface: &str,
    method: &str,
    args: &glib::Variant,
) -> Option<glib::Variant> {
    gio::bus_get_sync(gio::BusType::Session, gio::Cancellable::NONE)
        .ok()?
        .call_sync(
            Some("org.gnome.Shell"),
            path,
            interface,
            method,
            Some(args),
            None,
            gio::DBusCallFlags::NO_AUTO_START,
            SHELL_REPLY_MS,
            gio::Cancellable::NONE,
        )
        .ok()
}

fn major(version: &str) -> Option<u32> {
    version.split('.').next()?.parse().ok()
}

fn shell_blurs() -> bool {
    gtk::check_version(4, 24, 0).is_none()
        && ask_shell(
            "/org/gnome/Shell",
            "org.freedesktop.DBus.Properties",
            "Get",
            &glib::Variant::from(("org.gnome.Shell", "ShellVersion")),
        )
        .and_then(|reply| reply.child_value(0).as_variant()?.get::<String>())
        .and_then(|version| major(&version))
        .is_some_and(|version| version >= FIRST_GNOME_WITH_BLUR)
}

pub(crate) fn window_blurs() -> bool {
    static BLURS: OnceLock<bool> = OnceLock::new();
    *BLURS.get_or_init(|| shell_blurs())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_major_version_is_read_from_a_shell_version() {
        assert_eq!(major("46.0"), Some(46));
        assert_eq!(major("51.beta"), Some(51));
        assert_eq!(major(""), None);
    }
}
