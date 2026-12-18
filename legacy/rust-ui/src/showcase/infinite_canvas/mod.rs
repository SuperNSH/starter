mod board;
mod content;
mod draw;
mod index;
mod minimap;
mod perf;
mod state;
mod view;
mod viewport;

pub use view::*;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

pub const PAGE: Page = Page {
    key: "infinite_canvas",
    title: "Infinite canvas",
    summary: "Pan and zoom 20,000 notes, with culling, a minimap and a perf HUD.",
    icon: lucide!(
        r#"<path d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.33-6 4Z"/>"#
    ),
    symbol: "infinity",
    frame: Frame::Fixed,
    action: None,
    content: Content::Plain(|| infinite_canvas_page().into_element()),
};
