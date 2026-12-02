//! The shaders page's layout: the shader lab over the model viewer.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::{lab::shader_lab, viewer::model_viewer};
use crate::store::locale;
use crate::ui;

/// The page.
pub fn shaders_page() -> impl IntoElement {
    view().flex_1().bg(move || theme().background).child(
        ui::layout::page_scroll(0.0).child(
            ui::layout::page_body()
                .child(ui::text::page_intro(
                    locale::text("shaders.title"),
                    locale::text("shaders.summary"),
                ))
                .child(shader_lab())
                .child(model_viewer()),
        ),
    )
}
