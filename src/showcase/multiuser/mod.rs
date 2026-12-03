mod live;
mod model;
mod net;
mod peers;
mod session;
mod view;

pub use live::{Connector, Link, use_connector_for_process};
pub use view::*;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

pub const PAGE: Page = Page {
    key: "multiuser",
    title: "Multiuser canvas",
    summary: "A shared whiteboard with live peers, cursors and conflict-free edits.",
    icon: lucide!(
        r#"<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>"#
    ),
    symbol: "person.2",
    frame: Frame::Scrolls,
    action: None,
    content: Content::Plain(|| multiuser_page().into_element()),
};
