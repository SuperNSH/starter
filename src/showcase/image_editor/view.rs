//! The image editor page's layout: the tools and the stage, with the
//! adjustments, history and file panels beside it on a wide window and
//! below it on a phone.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::{panels, stage::stage, state::Editor, toolbar};
use crate::store::locale;
use crate::ui;

/// The page.
pub fn image_editor_page() -> impl IntoElement {
    let ed = Editor::new();
    view().flex_1().bg(move || theme().background).child(
        ui::layout::page_scroll(0.0).child(
            ui::layout::page_body()
                .child(ui::text::page_intro(
                    locale::text("image_editor.title"),
                    locale::text("image_editor.summary"),
                ))
                .child(
                    view()
                        .flex_row()
                        .flex_wrap()
                        .items_start()
                        .gap_4()
                        .child(
                            // Grows and shrinks: a phone narrower than the basis
                            // gets the column at its own width, the panels below.
                            view()
                                .flex_grow(1.0)
                                .flex_shrink(1.0)
                                .basis(px(520.0))
                                .min_w(px(0.0))
                                .gap_3()
                                .child(toolbar::toolbar(ed))
                                .child(stage(ed))
                                .child(toolbar::readout(ed)),
                        )
                        .child(
                            view()
                                .flex_grow(1.0)
                                .flex_shrink(1.0)
                                .basis(px(280.0))
                                .min_w(px(0.0))
                                .gap_4()
                                .child(panels::adjustments(ed))
                                .child(panels::history(ed))
                                .child(panels::file(ed)),
                        ),
                ),
        ),
    )
}
