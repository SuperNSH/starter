//! Deep links: `Route::from_url` parses the link. The system hands the app
//! links of the scheme `nsh.json` claims (`schemes`) through
//! `next_url_scheme_open`, the one that launched it included ([`listen`]);
//! a desktop launch argument and an embedding host's `host.on` wiring call
//! [`open`] too.

use std::sync::OnceLock;

use nsh_core::prelude::*;

use crate::{routes::Route, store::nav};

pub use crate::routes::SCHEME;

/// A deep link from the desktop launch arguments, read once at startup.
static PENDING: OnceLock<String> = OnceLock::new();

/// Stages `url` from the launch arguments (`main`, before the engine ran).
pub fn from_launch(url: impl Into<String>) {
    let _ = PENDING.set(url.into());
}

/// Opens `url` (`nsh-starter://<segment>/<segment>…`): the route it names,
/// or `None` when it is not one of the app's. The seam an embedding host's
/// delivery wires into.
pub fn open(url: &str) -> Option<Route> {
    let route = Route::from_url(url)?;
    nav::open(route);
    Some(route)
}

/// Opens each link the system hands the app, for as long as the shell lives.
pub fn listen() {
    let owner = Owner::current();
    spawn(async move {
        loop {
            let url = next_url_scheme_open().await;
            if !owner.is_live() {
                break;
            }
            open(&url);
        }
    });
}

/// The link among a later launch's arguments, if it carries one.
pub fn link_in(args: &[String]) -> Option<&str> {
    args.iter()
        .map(String::as_str)
        .find(|arg| arg.starts_with(SCHEME))
}

/// With `"singleInstance"` on (Windows, Linux), a second launch hands its
/// arguments here and exits: its window comes forward and its link opens.
pub fn listen_second_instances() {
    let owner = Owner::current();
    let window = nsh_core::element::desktop::current_window();
    spawn(async move {
        loop {
            let launch = next_second_instance().await;
            if !owner.is_live() {
                break;
            }
            window.show();
            window.focus();
            if let Some(url) = link_in(&launch.args) {
                open(url);
            }
        }
    });
}

pub fn has_pending() -> bool {
    PENDING.get().is_some()
}

/// Opens the launch argument, once, from the shell's install.
pub fn open_pending() {
    if let Some(url) = PENDING.get() {
        open(url);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_later_launch_carries_its_link_among_other_arguments() {
        let args = ["--flag".to_owned(), "nsh-starter://items/4".to_owned()];
        assert_eq!(link_in(&args), Some("nsh-starter://items/4"));
        assert_eq!(link_in(&["other://x".to_owned()]), None);
    }
}
