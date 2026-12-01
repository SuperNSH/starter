//! Tutorial: a guided tour that spotlights controls one step at a time.
//!
//! Test: `tests/tutorial.rs`.

mod dashboard;
mod overlay;
mod state;
mod tour;
mod view;

pub use view::*;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

/// The page's record: everything the shell knows about it.
pub const PAGE: Page = Page {
    key: "tutorial",
    title: "Tutorial",
    summary: "A guided tour that spotlights controls one step at a time.",
    icon: lucide!(
        r#"<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>"#
    ),
    symbol: "lightbulb",
    frame: Frame::Scrolls,
    action: None,
    content: Content::Plain(|| tutorial_page().into_element()),
};
