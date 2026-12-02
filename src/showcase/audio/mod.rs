//! Audio: a zoomable waveform over a synthetic clip with a looping
//! player that plays it through the speakers, and a live input section
//! with a level meter, gain, a rolling waveform and an FFT spectrum. The
//! app clock moves both; the speaker's position corrects the playhead.
//!
//! Test: `tests/audio.rs`.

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

/// The page's record: everything the shell knows about it.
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
