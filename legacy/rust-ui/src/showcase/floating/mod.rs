mod bodies;
mod geometry;
mod paint;
mod palette;
mod state;
mod view;

pub use view::*;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

pub const PAGE: Page = Page {
    key: "floating",
    title: "Floating UI",
    summary: "Tool palettes that float, dock and remember where they were.",
    icon: lucide!(
        r#"<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M10 4v4"/><path d="M2 8h20"/><path d="M6 4v4"/>"#
    ),
    symbol: "macwindow.on.rectangle",
    frame: Frame::Scrolls,
    action: None,
    content: Content::Plain(|| floating_page().into_element()),
};
