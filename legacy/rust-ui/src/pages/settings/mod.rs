mod updates;
mod view;

pub use view::settings_page;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

pub const PAGE: Page = Page {
    key: "settings",
    title: "Settings",
    summary: "Your account, your name, the language, the appearance and telemetry.",
    icon: lucide!(
        r#"<path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>"#
    ),
    symbol: "gearshape",
    frame: Frame::Scrolls,
    action: None,
    content: Content::Plain(|| settings_page().into_element()),
};
