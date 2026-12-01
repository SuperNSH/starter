//! Infinite canvas: a pannable, zoomable field of up to 20,000 generated
//! notes. The camera lives in signals; the scene is culled through a grid
//! index and drawn at a level of detail picked by the zoom, under a perf
//! HUD and over a minimap. `content.rs` grows the field, `index.rs` finds
//! notes in space, `viewport.rs` is the camera math, `draw.rs` paints,
//! `board.rs` takes the input, `state.rs` holds the signals and actions.
//!
//! Test: `tests/infinite_canvas.rs`.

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

/// The page's record: everything the shell knows about it.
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
