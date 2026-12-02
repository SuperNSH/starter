//! Error playground: raise every kind of error and watch each surface handle it.
//!
//! Test: `tests/errors.rs`.

mod async_ops;
mod boundary;
mod crash;
mod fs;
mod log;
mod render;
mod structured;
mod surfaces;
mod view;

pub use view::*;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

/// The page's record: everything the shell knows about it.
pub const PAGE: Page = Page {
    key: "errors",
    title: "Error playground",
    summary: "Raise every kind of error and watch each surface handle it.",
    icon: lucide!(
        r#"<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>"#
    ),
    symbol: "exclamationmark.triangle",
    frame: Frame::Scrolls,
    action: None,
    content: Content::Plain(|| errors_page().into_element()),
};
