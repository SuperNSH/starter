use std::sync::OnceLock;

use nsh_core::prelude::*;

use crate::{routes::Route, store::nav};

pub use crate::routes::SCHEME;

static PENDING: OnceLock<String> = OnceLock::new();

pub fn from_launch(url: impl Into<String>) {
    let _ = PENDING.set(url.into());
}

pub fn open(url: &str) -> Option<Route> {
    let route = Route::from_url(url)?;
    nav::open(route);
    Some(route)
}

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

pub fn link_in(args: &[String]) -> Option<&str> {
    args.iter()
        .map(String::as_str)
        .find(|arg| arg.starts_with(SCHEME))
}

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
