//! Navigation: the pages pushed over Home. Every entry point (sidebar,
//! tabs, palette, back, deep links, a page's own button) drives this one
//! stack, and an undo snapshot is taken at each change.

use nsh_core::prelude::*;

use crate::{
    routes::Route,
    services::analytics,
    store::{
        config,
        undo::{self, Change},
    },
};

/// The pages pushed over Home, bottom to top.
#[derive(Default, Clone, PartialEq)]
pub struct Routes(pub Vec<Route>);

/// The stack, a signal of the surface's.
pub fn stack() -> Signal<Routes> {
    global::<Routes>()
}

/// How many pages are pushed.
pub fn depth() -> usize {
    stack().with_untracked(|routes| routes.0.len())
}

/// The page on top, or Home. Tracked: read it in bindings.
pub fn current() -> Route {
    stack()
        .with(|routes| routes.0.last().copied())
        .unwrap_or(Route::Home)
}

/// Snapshots the stack for undo before a change, labelled `label`.
fn record(label: String) {
    undo::record(label, Change::Nav(stack().get_untracked().0));
}

/// "Go to Settings": the label of a step to `route`.
fn go_to(route: Route) -> String {
    let path = if route == Route::Home {
        "home".to_owned()
    } else {
        route.path()
    };
    let mut chars = path.chars();
    let title: String = chars
        .next()
        .map(|first| first.to_uppercase().chain(chars).collect())
        .unwrap_or_default();
    format!("Go to {title}")
}

/// Tells telemetry a page opened (the gate decides whether it is kept).
fn track_open(route: Route) {
    analytics::track("page_open", serde_json::json!({ "page": route.path() }));
}

/// Opens `route` in the place of whatever was pushed (a tab, a sidebar
/// row, a palette destination, a deep link). A detail brings its parent.
pub fn open(route: Route) {
    record(go_to(route));
    track_open(route);
    let pages = match (route.parent(), route) {
        (Some(parent), _) => vec![parent, route],
        (_, Route::Home) => Vec::new(),
        (_, _) => vec![route],
    };
    stack().set(Routes(pages));
}

pub fn restore(route: Route) {
    let pages = match (route.parent(), route) {
        (Some(parent), _) => vec![parent, route],
        (_, Route::Home) => Vec::new(),
        (_, _) => vec![route],
    };
    stack().set(Routes(pages));
}

/// Whether the frame shows a pushed screen itself (the phone shell's
/// stack does; the desktop shell's pages present their own).
#[derive(Default, Clone, PartialEq)]
struct PushesChildren(bool);

/// The frame says whether it pushes child screens. The phone shell sets
/// it while it is up.
pub fn set_pushes_children(on: bool) {
    global::<PushesChildren>().set(PushesChildren(on));
}

/// Opens `route` as a screen of its own where the frame pushes child
/// screens, and says whether it did. Where it did not (desktop widths, a
/// page mounted alone in a test), the caller presents the content itself.
pub fn push_child(route: impl Into<Route>) -> bool {
    let pushes = global::<PushesChildren>().get_untracked().0;
    if pushes {
        push(route.into());
    }
    pushes
}

/// Pushes `route` over what is open; one already in the stack (a double
/// tap) is not pushed twice.
pub fn push(route: Route) {
    record(go_to(route));
    track_open(route);
    stack().update(|routes| {
        if !routes.0.contains(&route) {
            routes.0.push(route);
        }
    });
}

/// Pops the top page (the shell's back handler), recorded for undo.
pub fn pop() {
    record("Go back".to_owned());
    stack().update(|routes| {
        routes.0.pop();
    });
}

/// The user popped natively (system back, swipe): pages from `depth` up
/// go, recorded for undo.
pub fn truncate(depth: usize) {
    let gone = stack().with_untracked(|routes| routes.0.len() > depth);
    if gone {
        record("Go back".to_owned());
    }
    stack().update(|routes| routes.0.truncate(depth));
}

pub fn restore_last_route(linked: bool) {
    if !linked {
        let saved = config::peek().last_route;
        let segments: Vec<&str> = saved.split('/').filter(|part| !part.is_empty()).collect();
        if let Some(route) = Route::parse(&segments).filter(|route| *route != Route::Home) {
            restore(route);
        }
    }
    effect(move || {
        let path = current().path();
        untracked(|| save_route(path));
    });
}

pub fn flush_last_route() {
    save_route(
        stack().with_untracked(|routes| routes.0.last().copied().unwrap_or(Route::Home).path()),
    );
}

fn save_route(path: String) {
    if config::unreadable() {
        return;
    }
    let mut stored = config::load();
    if stored.last_route != path {
        stored.last_route = path;
        let _ = config::save(&stored);
    }
}
