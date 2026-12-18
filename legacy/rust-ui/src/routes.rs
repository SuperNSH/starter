use nsh_core::element::AnyElement;

use crate::showcase;

pub const SCHEME: &str = "nsh-starter://";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Route {
    Home,
    Items,
    ItemsDetail(u64),
    SignIn,
    Settings,
    Diagnostics,
    Showcase(showcase::Route),
}

impl Route {
    pub fn id(self) -> Option<u64> {
        match self {
            Route::ItemsDetail(id) => Some(id),
            Route::Showcase(route) => route.id(),
            _ => None,
        }
    }

    pub fn parent(self) -> Option<Route> {
        match self {
            Route::ItemsDetail(_) => Some(Route::Items),
            Route::Showcase(route) => route.parent().map(Route::Showcase),
            _ => None,
        }
    }

    pub fn stack_key(self) -> String {
        format!("/{}", self.path())
    }

    pub fn path(self) -> String {
        match self {
            Route::Home => String::new(),
            Route::Items => "items".into(),
            Route::ItemsDetail(id) => format!("items/{id}"),
            Route::SignIn => "sign_in".into(),
            Route::Settings => "settings".into(),
            Route::Diagnostics => "diagnostics".into(),
            Route::Showcase(route) => route.path(),
        }
    }

    pub fn parse(segments: &[&str]) -> Option<Route> {
        match segments {
            [] => Some(Route::Home),
            ["items"] => Some(Route::Items),
            ["items", id] => Some(Route::ItemsDetail(id.parse().ok()?)),
            ["sign_in"] => Some(Route::SignIn),
            ["settings"] => Some(Route::Settings),
            ["diagnostics"] => Some(Route::Diagnostics),
            other => showcase::Route::parse(other).map(Route::Showcase),
        }
    }

    pub fn from_url(url: &str) -> Option<Route> {
        let path = url.strip_prefix(SCHEME)?;
        Route::parse(&path.split('/').collect::<Vec<_>>())
    }
}

impl From<showcase::Route> for Route {
    fn from(route: showcase::Route) -> Self {
        Route::Showcase(route)
    }
}

pub struct Page {
    pub key: &'static str,
    pub title: &'static str,
    pub summary: &'static str,
    pub icon: &'static str,
    pub symbol: &'static str,
    pub frame: Frame,
    pub action: Option<HeaderAction>,
    pub content: Content,
}

pub enum Content {
    Plain(fn() -> AnyElement),
    WithId(fn(u64) -> AnyElement),
}

#[derive(Clone, Copy, PartialEq, Eq)]
pub enum Frame {
    Scrolls,
    Fixed,
    OwnStack,
}

pub struct HeaderAction {
    pub test_id: &'static str,
    pub label: &'static str,
    pub symbol: &'static str,
    pub run: fn(),
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_link_names_its_route() {
        assert_eq!(
            Route::from_url("nsh-starter://diagnostics"),
            Some(Route::Diagnostics)
        );
        assert_eq!(Route::from_url("other://diagnostics"), None);
        assert_eq!(Route::parse(&[]), Some(Route::Home));
        assert_eq!(Route::parse(&["nowhere"]), None);
    }

    #[test]
    fn an_item_link_carries_its_id_and_sits_on_its_list() {
        assert_eq!(
            Route::from_url("nsh-starter://items/4"),
            Some(Route::ItemsDetail(4))
        );
        assert_eq!(Route::ItemsDetail(4).path(), "items/4");
        assert_eq!(Route::ItemsDetail(4).id(), Some(4));
        assert_eq!(Route::ItemsDetail(4).parent(), Some(Route::Items));
        assert_eq!(Route::parse(&["items", "x"]), None);
        assert_eq!(Route::parse(&["sign_in"]), Some(Route::SignIn));
    }
}
