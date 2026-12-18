mod decode;
mod dsp;
mod live;
mod mic;
mod source;
mod speaker;
mod transport;
mod view;

pub use view::*;

use nsh_core::prelude::IntoElement;

use crate::routes::{Content, Frame, Page};
use crate::ui::icons::lucide;

pub const PAGE: Page = Page {
    key: "audio",
    title: "Audio",
    summary: "Waveforms, a level meter, a spectrum and a scrubbable player.",
    icon: lucide!(
        r#"<path d="M2 13a2 2 0 0 0 2-2V7a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0V4a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0v-4a2 2 0 0 1 2-2"/>"#
    ),
    symbol: "waveform",
    frame: Frame::Scrolls,
    action: None,
    content: Content::Plain(|| audio_page().into_element()),
};
