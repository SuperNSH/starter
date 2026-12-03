use nsh_core::prelude::*;

use crate::{
    routes::Route,
    services::analytics,
    store::{
        config,
        undo::{self, Change},
    },
};

#[derive(Default, Clone, PartialEq)]
pub struct Routes(pub Vec<Route>);

pub fn stack() -> Signal<Routes> {
    global::<Routes>()
}

pub fn depth() -> usize {
    stack().with_untracked(|routes| routes.0.len())
}

pub fn current() -> Route {
    stack()
        .with(|routes| routes.0.last().copied())
        .unwrap_or(Route::Home)
}

fn record(label: String) {
    undo::record(label, Change::Nav(stack().get_untracked().0));
}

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

fn track_open(route: Route) {
    analytics::track("page_open", serde_json::json!({ "page": route.path() }));
}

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

#[derive(Default, Clone, PartialEq)]
struct PushesChildren(bool);

pub fn set_pushes_children(on: bool) {
    global::<PushesChildren>().set(PushesChildren(on));
}

pub fn push_child(route: impl Into<Route>) -> bool {
    let pushes = global::<PushesChildren>().get_untracked().0;
    if pushes {
        push(route.into());
    }
    pushes
}

pub fn push(route: Route) {
    record(go_to(route));
    track_open(route);
    stack().update(|routes| {
        if !routes.0.contains(&route) {
            routes.0.push(route);
        }
    });
}

pub fn pop() {
    record("Go back".to_owned());
    stack().update(|routes| {
        routes.0.pop();
    });
}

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
