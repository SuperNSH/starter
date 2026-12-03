pub mod calendar_view;
pub mod carousel_view;
pub mod chat;
pub mod grid;
pub mod orders;
pub mod pager;
pub mod quotes;
pub mod tree;
mod view;

pub use view::*;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

pub const PAGE: Page = Page {
    key: "lists",
    title: "Lists",
    summary: "Tables, a tree, a calendar, a chat and a carousel.",
    icon: lucide!(r#"<path d="M3 5h.01M3 12h.01M3 19h.01M8 5h13M8 12h13M8 19h13"/>"#),
    symbol: "list.bullet",
    frame: Frame::Fixed,
    action: None,
    content: Content::Plain(|| lists_page().into_element()),
};
