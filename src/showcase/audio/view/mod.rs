//! The audio page's layout: the clip player over the live input.

mod clip;
mod draw;
mod live;
mod parts;

use nsh_base::theme;
use nsh_core::prelude::*;

use crate::store::locale;
use crate::ui;

/// The page.
pub fn audio_page() -> impl IntoElement {
    view().flex_1().bg(move || theme().background).child(
        ui::layout::page_scroll(0.0).child(
            ui::layout::page_body()
                .child(ui::text::page_intro(
                    locale::text("audio.title"),
                    locale::text("audio.summary"),
                ))
                .child(clip::clip_player())
                .child(live::live_input()),
        ),
    )
}
