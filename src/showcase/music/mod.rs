//! Music: an album library with generated covers, album tracks, a
//! reorderable playlist, an Up next queue and a now-playing bar over an
//! engine on the app clock that plays each album's synthesized loop
//! through the speakers where sound plays.
//!
//! Test: `tests/music.rs`.

mod covers;
mod model;
mod output;
mod player;
mod state;
#[cfg(test)]
mod synth;
mod view;

pub use view::*;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

/// The page's record: everything the shell knows about it.
pub const PAGE: Page = Page {
    key: "music",
    title: "Music",
    summary: "Albums, a reorderable playlist, a queue and a now-playing bar.",
    icon: lucide!(
        r#"<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>"#
    ),
    symbol: "music.note",
    frame: Frame::Fixed,
    action: None,
    content: Content::Plain(|| music_page().into_element()),
};
