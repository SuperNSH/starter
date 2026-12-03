pub mod ai_chat;
pub mod analytics;
pub mod audio;
pub mod canvas;
pub mod data;
pub mod errors;
pub mod floating;
pub mod forms;
pub mod gallery;
pub mod image_editor;
pub mod infinite_canvas;
pub mod lists;
pub mod motion;
pub mod multiuser;
pub mod music;
pub mod native_vs_app;
pub mod overlays;
pub mod platform;
pub mod query_lab;
pub mod remote_screen;
mod routes;
pub mod shaders;
pub mod system;
pub mod tutorial;

pub use routes::Route;

use crate::routes::Page;
use crate::store::nav;

impl Route {
    pub fn page(self) -> &'static Page {
        match self {
            Route::Gallery => &gallery::PAGE,
            Route::NativeVsApp => &native_vs_app::PAGE,
            Route::Forms => &forms::PAGE,
            Route::Data => &data::PAGE,
            Route::DataItem(_) => &data::ITEM,
            Route::DataDevtools => &data::DEVTOOLS,
            Route::Lists => &lists::PAGE,
            Route::Canvas => &canvas::PAGE,
            Route::Motion => &motion::PAGE,
            Route::Overlays => &overlays::PAGE,
            Route::Platform => &platform::PAGE,
            Route::PlatformDevice => &platform::DEVICE,
            Route::RemoteScreen => &remote_screen::PAGE,
            Route::InfiniteCanvas => &infinite_canvas::PAGE,
            Route::Multiuser => &multiuser::PAGE,
            Route::Shaders => &shaders::PAGE,
            Route::ImageEditor => &image_editor::PAGE,
            Route::Analytics => &analytics::PAGE,
            Route::Music => &music::PAGE,
            Route::Audio => &audio::PAGE,
            Route::AiChat => &ai_chat::PAGE,
            Route::Tutorial => &tutorial::PAGE,
            Route::Errors => &errors::PAGE,
            Route::QueryLab => &query_lab::PAGE,
            Route::System => &system::PAGE,
            Route::Floating => &floating::PAGE,
        }
    }
}

pub const SIDEBAR: &[Route] = &[
    Route::Gallery,
    Route::NativeVsApp,
    Route::Forms,
    Route::Data,
    Route::DataDevtools,
    Route::Lists,
    Route::Canvas,
    Route::InfiniteCanvas,
    Route::Multiuser,
    Route::Shaders,
    Route::ImageEditor,
    Route::Motion,
    Route::Overlays,
    Route::Platform,
    Route::PlatformDevice,
    Route::RemoteScreen,
    Route::Analytics,
    Route::Music,
    Route::Audio,
    Route::AiChat,
    Route::Tutorial,
    Route::Errors,
    Route::QueryLab,
    Route::System,
    Route::Floating,
];

pub const TABS: &[Route] = &[Route::Forms, Route::Data, Route::Motion];

pub const HOME_ROWS: &[(&str, &str, fn())] = &[
    ("page-data_item", "Open data item 3", || {
        nav::push(Route::DataItem(3).into())
    }),
    ("page-deep-link", "Open a deep link", || {
        if let Some(route) = crate::routes::Route::from_url("nsh-starter://data/item/7") {
            nav::open(route);
        }
    }),
];

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_pushed_screen_has_its_own_record() {
        assert_eq!(Route::DataItem(3).page().key, "data_item");
        assert_eq!(Route::Data.page().key, "data");
    }
}
