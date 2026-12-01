//! Image editor: an RGBA document held in Rust, painted with brush,
//! eraser, shapes and fill, cropped, turned and flipped, adjusted with
//! live filters, undone through a bounded history, opened from and
//! exported to PNG; JPEGs open too.
//!
//! Test: `tests/image_editor.rs`.

mod doc;
mod filters;
mod history;
mod inflate;
mod jpeg;
mod paint;
mod panels;
mod png;
mod stage;
mod state;
mod toolbar;
mod view;
mod widgets;

pub use view::*;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

/// The page's record: everything the shell knows about it.
pub const PAGE: Page = Page {
    key: "image_editor",
    title: "Image editor",
    summary: "Brush, shapes, crop, rotate and filters with undo.",
    icon: lucide!(
        r#"<rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/>"#
    ),
    symbol: "photo",
    frame: Frame::Scrolls,
    action: None,
    content: Content::Plain(|| image_editor_page().into_element()),
};
