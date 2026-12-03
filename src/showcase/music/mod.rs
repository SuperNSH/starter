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
