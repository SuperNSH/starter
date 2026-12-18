#[macro_use]
extern crate rust_i18n;

use nsh_base::theme;
use nsh_core::{element::desktop::window as app_window, prelude::*};

i18n!("i18n", fallback = "en");

#[forbid(unsafe_code)]
pub mod error;
pub mod native;
#[forbid(unsafe_code)]
pub mod pages;
#[forbid(unsafe_code)]
pub mod routes;
#[forbid(unsafe_code)]
pub mod services;
#[forbid(unsafe_code)]
pub mod shell;
#[forbid(unsafe_code)]
pub mod showcase;
#[forbid(unsafe_code)]
pub mod startup;
#[forbid(unsafe_code)]
pub mod store;
#[forbid(unsafe_code)]
pub mod ui;

#[native_module("nsh-starter/native")]
fn native(registry: &mut Registry) {
    registry.register::<App>();
    registry.assets(nsh_core::element::assets!());
}

#[native_components(ios)]
fn ios_components(components: &nsh_platform_ios::Components) {
    native::soft_edges::register(components);
    native::controls::register_ios(components);
    native::kit::register_ios(components);
}

#[native_components(macos)]
fn macos_components(components: &nsh_platform_macos::Components) {
    native::controls::register_macos(components);
    native::kit::register_macos(components);
    native::command_bar::register_macos(components);
    native::notch::register_macos(components);
    native::menubar_chart::register_macos(components);
}

#[component]
pub fn App() -> impl IntoElement {
    app_window()
        .id("main")
        .restore_bounds(true)
        .title(services::manifest::info().0.to_string())
        .attributes(move || ui::glass::window_attributes(ui::glass::on(), os()))
        .content(|| {
            if let Some(dir) = services::logging::default_dir() {
                services::logging::init_file(dir);
            }
            services::crash_report::install(data_dir());
            store::locale::restore();
            startup::install();
            view()
                .flex_1()
                .text_color(move || theme().foreground)
                .child(shell::shell())
        })
}
