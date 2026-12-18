mod board;
mod catalog;
mod clock;
mod controls;
mod floaters;
mod gated;
mod menubar;
mod metrics;
mod platform;
mod source;
mod view;
mod widgets;

pub use view::*;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

pub const PAGE: Page = Page {
    key: "system",
    title: "System widgets",
    summary: "Battery, volume and brightness controls and desktop-style widgets.",
    icon: lucide!(r#"<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>"#),
    symbol: "gauge",
    frame: Frame::Scrolls,
    action: None,
    content: Content::Plain(|| system_page().into_element()),
};
