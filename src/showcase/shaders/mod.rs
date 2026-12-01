//! Shaders: four WGSL programs on the `shader` element (plasma, a
//! Mandelbrot/Julia explorer, a touch ripple, a raymarched scene) with
//! the app's clock, speed and sliders, and a 3D model viewer that parses
//! OBJ and projects, culls, shades and sorts it on the CPU.
//!
//! Test: `tests/shaders.rs`.

mod demos;
mod lab;
mod obj;
mod render;
mod view;
mod viewer;
mod widgets;

pub use view::*;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

/// The page's record: everything the shell knows about it.
pub const PAGE: Page = Page {
    key: "shaders",
    title: "Shaders",
    summary: "WGSL shaders driven by time and touch, and a 3D model viewer.",
    icon: lucide!(
        r#"<path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>"#
    ),
    symbol: "sparkles",
    frame: Frame::Scrolls,
    action: None,
    content: Content::Plain(|| shaders_page().into_element()),
};
