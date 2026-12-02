//! The controls around the stage: the tool row with its color and size,
//! the document actions (undo, redo, rotate, flip, zoom), and the crop
//! bar while a crop waits for Apply.

use nsh_core::prelude::*;

use super::{
    state::{Editor, SWATCHES, Tool, swatch_color},
    widgets::{action, slider_row, swatch},
};
use crate::ui;

const SWATCH_NAMES: [&str; SWATCHES] = [
    "Ink", "Paper", "Chart 1", "Chart 2", "Chart 3", "Chart 4", "Chart 5", "Alert",
];

fn row() -> nsh_core::element::View {
    view().flex_row().flex_wrap().items_center().gap_2()
}

/// The tools, each a choice; picking one drops a waiting crop unless the
/// pick is Crop itself.
fn tools(ed: Editor) -> impl IntoElement {
    row().test_id("editor-tools").children(Tool::ALL.map(|t| {
        ui::button::choice_button(
            t.name(),
            t.name(),
            move || ed.tool.get() == t,
            false,
            move || {
                ed.tool.set(t);
                if t != Tool::Crop {
                    ed.crop.set(None);
                }
                ed.status.set(format!("{} tool", t.name()));
            },
        )
    }))
}

/// The paint color and the stroke width.
fn ink(ed: Editor) -> impl IntoElement {
    row()
        .gap_3()
        // Eight 44-point swatches are wider than a phone: the row shrinks
        // to the screen and wraps.
        .child(
            row()
                .flex_shrink(1.0)
                .min_w(px(0.0))
                .children((0..SWATCHES).map(|i| {
                    swatch(
                        SWATCH_NAMES[i],
                        Prop::bind(move || ed.swatch.get() == i),
                        move || swatch_color(i),
                        move || ed.swatch.set(i),
                    )
                })),
        )
        .child(
            view()
                .flex_1()
                .min_w(px(180.0))
                .child(slider_row("Size", ed.size, 1.0, 40.0)),
        )
}

/// Undo and redo, the quarter turns and flips, and the view's zoom.
fn actions(ed: Editor) -> impl IntoElement {
    let can_undo = computed(move || ed.history.with(|h| h.can_undo()));
    let can_redo = computed(move || ed.history.with(|h| h.can_redo()));
    row()
        .child(action(
            "Undo",
            move || !can_undo.get(),
            move || {
                ed.travel("Undo", |h| {
                    h.undo();
                })
            },
        ))
        .child(action(
            "Redo",
            move || !can_redo.get(),
            move || {
                ed.travel("Redo", |h| {
                    h.redo();
                })
            },
        ))
        .child(ui::tabs::toolbar_divider())
        .child(action("Rotate left", false, move || {
            ed.transform("Rotate left", |i| i.rotate_ccw())
        }))
        .child(action("Rotate right", false, move || {
            ed.transform("Rotate right", |i| i.rotate_cw())
        }))
        .child(action("Flip H", false, move || {
            ed.transform("Flip horizontal", |i| i.flip_h())
        }))
        .child(action("Flip V", false, move || {
            ed.transform("Flip vertical", |i| i.flip_v())
        }))
        .child(ui::tabs::toolbar_divider())
        .child(action("Zoom out", false, move || ed.zoom_by(1.0 / 1.25)))
        .child(action("Zoom in", false, move || ed.zoom_by(1.25)))
        .child(action("Fit", false, move || ed.fit()))
}

/// The bar a pending crop shows: its size, Apply and Cancel.
fn crop_bar(ed: Editor) -> impl IntoElement {
    let pending = computed(move || ed.crop.get().is_some());
    row()
        .child(ui::text::muted(move || match ed.crop.get() {
            Some(r) => format!("Crop to {} × {}", r.w, r.h),
            None if ed.tool.get() == Tool::Crop => "Drag over the image to crop".to_owned(),
            None => String::new(),
        }))
        .child(action(
            "Apply crop",
            move || !pending.get(),
            move || ed.apply_crop(),
        ))
        .child(action(
            "Cancel crop",
            move || !pending.get(),
            move || ed.crop.set(None),
        ))
}

/// Everything above the stage.
pub(crate) fn toolbar(ed: Editor) -> impl IntoElement {
    let cropping = computed(move || ed.tool.get() == Tool::Crop || ed.crop.get().is_some());
    view()
        .gap_3()
        .child(tools(ed))
        .child(ink(ed))
        .child(actions(ed))
        .child(when(move || cropping.get(), move || crop_bar(ed)))
}

/// The line under the stage: the size, the zoom and the last thing done.
pub(crate) fn readout(ed: Editor) -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .justify_between()
        .gap_2()
        .child(
            view()
                .test_id("editor-size")
                .child(ui::text::muted(move || {
                    let (w, h) = ed.history.with(|h| {
                        let c = h.current();
                        (c.w, c.h)
                    });
                    format!("{w} × {h} px · zoom {}%", (ed.zoom.get() * 100.0).round())
                })),
        )
        .child(
            view()
                .test_id("editor-status")
                .child(ui::text::muted(move || ed.status.get())),
        )
}
