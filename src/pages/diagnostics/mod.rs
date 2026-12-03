mod view;

pub use view::diagnostics_page;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

pub const PAGE: Page = Page {
    key: "diagnostics",
    title: "Diagnostics",
    summary: "Config, capabilities, tasks, events and the log.",
    icon: lucide!(r#"<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>"#),
    symbol: "waveform.path.ecg",
    frame: Frame::Scrolls,
    action: None,
    content: Content::Plain(|| diagnostics_page().into_element()),
};
