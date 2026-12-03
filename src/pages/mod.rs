pub mod diagnostics;
pub mod home;
pub mod items;
pub mod settings;
pub mod sign_in;

use std::sync::LazyLock;

use crate::routes::{Page, Route};
use crate::showcase;
use crate::store::locale;
use crate::store::nav;

impl Route {
    pub fn page(self) -> &'static Page {
        match self {
            Route::Home => &home::PAGE,
            Route::Items => &items::PAGE,
            Route::ItemsDetail(_) => &items::DETAIL,
            Route::SignIn => &sign_in::PAGE,
            Route::Settings => &settings::PAGE,
            Route::Diagnostics => &diagnostics::PAGE,
            Route::Showcase(route) => route.page(),
        }
    }

    pub fn title(self) -> String {
        let page = self.page();
        let title = locale::page_title(page.key, page.title);
        match self.id() {
            Some(id) => format!("{title} {id}"),
            None => title.to_owned(),
        }
    }
}

pub fn sidebar() -> &'static [Route] {
    static LIST: LazyLock<Vec<Route>> = LazyLock::new(|| {
        let mut list = vec![Route::Home];
        list.extend(showcase::SIDEBAR.iter().copied().map(Route::Showcase));
        list.push(Route::Items);
        list.push(Route::Settings);
        list.push(Route::Diagnostics);
        list
    });
    &LIST
}

pub fn tabs() -> &'static [Route] {
    static LIST: LazyLock<Vec<Route>> = LazyLock::new(|| {
        let mut list = vec![Route::Home];
        list.extend(showcase::TABS.iter().copied().map(Route::Showcase));
        list.push(Route::Items);
        list
    });
    &LIST
}

pub type HomeRow = (&'static str, &'static str, fn());

pub fn home_rows() -> &'static [HomeRow] {
    static LIST: LazyLock<Vec<HomeRow>> = LazyLock::new(|| {
        let mut list: Vec<HomeRow> = vec![("page-items_detail", "Open item 3", || {
            nav::push(Route::ItemsDetail(3))
        })];
        list.push(("page-sign_in", "Sign in", || nav::push(Route::SignIn)));
        list.extend_from_slice(showcase::HOME_ROWS);
        list
    });
    &LIST
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_key_is_its_routes_name_in_snake_case() {
        for route in sidebar() {
            let debug = format!("{route:?}");
            let name = debug.trim_start_matches("Showcase(").trim_end_matches(')');
            let mut snake = String::new();
            for (at, letter) in name.chars().enumerate() {
                if letter.is_uppercase() && at > 0 {
                    snake.push('_');
                }
                snake.extend(letter.to_lowercase());
            }
            assert_eq!(route.page().key, snake, "{route:?}");
        }
    }

    #[test]
    fn every_listed_screen_opens_from_its_link() {
        let unlisted = [Route::ItemsDetail(3), Route::SignIn];
        for route in sidebar().iter().chain(&unlisted) {
            let path = route.path();
            let segments: Vec<&str> = if path.is_empty() {
                Vec::new()
            } else {
                path.split('/').collect()
            };
            assert_eq!(Route::parse(&segments), Some(*route), "{path}");
        }
    }
}
