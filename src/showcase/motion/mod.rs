mod composite;
mod drag_drop;
mod header;
mod reduced;
mod reorder;
mod scrub;
mod shared;
mod springs;
mod swipe;
mod transform;
mod transitions;
mod view;

pub use view::*;
use view::{Said, tab_bar};

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

pub const PAGE: Page = Page {
    key: "motion",
    title: "Motion",
    summary: "Springs, transitions, swipe rows and gestures.",
    icon: lucide!(
        r#"<path d="M12.8 19.6A2 2 0 1 0 14 16H2m15.5-8a2.5 2.5 0 1 1 2 4H2m7.8-7.6A2 2 0 1 1 11 8H2"/>"#
    ),
    symbol: "wind",
    frame: Frame::Scrolls,
    action: None,
    content: Content::Plain(|| motion_page().into_element()),
};
