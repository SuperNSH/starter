//! AI chat: a streaming assistant chat with conversations and markdown replies.
//!
//! Test: `tests/ai_chat.rs`.

mod composer;
mod markdown;
mod messages;
mod model;
mod render;
mod state;
mod view;

pub use view::*;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

/// The page's record: everything the shell knows about it.
pub const PAGE: Page = Page {
    key: "ai_chat",
    title: "AI chat",
    summary: "A streaming assistant chat with conversations and markdown replies.",
    icon: lucide!(r#"<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>"#),
    symbol: "bubble.left.and.bubble.right",
    frame: Frame::Fixed,
    action: None,
    content: Content::Plain(|| ai_chat_page().into_element()),
};
