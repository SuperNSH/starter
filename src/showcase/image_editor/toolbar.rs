//! The controls around the stage: the tool row with its color and size,
//! the document actions (undo, redo, rotate, flip, zoom), and the crop
//! bar while a crop waits for Apply.

use nsh_core::prelude::*;

use super::{
    state::{Editor, SWATCHES, Tool, swatch_color},
    widgets::{action, slider_row, swatch, tool_label, tr},
};
use crate::store::locale;
use crate::ui;
use rust_i18n::t;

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
            move || {
                locale::app_locale();
                tool_label(t)
            },
            t.name(),
            move || ed.tool.get() == t,
            false,
            move || {
                ed.tool.set(t);
                if t != Tool::Crop {
                    ed.crop.set(None);
                }
                ed.status
                    .set(t!("image_editor.status.tool", tool = tool_label(t)).to_string());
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
        .child(view().flex_1().min_w(px(180.0)).child(slider_row(
            "Size",
            "image_editor.size",
            ed.size,
            1.0,
            40.0,
        )))
}

/// Undo and redo, the quarter turns and flips, and the view's zoom.
fn actions(ed: Editor) -> impl IntoElement {
    let can_undo = computed(move || ed.history.with(|h| h.can_undo()));
    let can_redo = computed(move || ed.history.with(|h| h.can_redo()));
    row()
        .child(action(
            locale::text("image_editor.undo"),
            move || !can_undo.get(),
            move || {
                ed.travel(&tr("image_editor.undo"), |h| {
                    h.undo();
                })
            },
        ))
        .child(action(
            locale::text("image_editor.redo"),
            move || !can_redo.get(),
            move || {
                ed.travel(&tr("image_editor.redo"), |h| {
                    h.redo();
                })
            },
        ))
        .child(ui::tabs::toolbar_divider())
        .child(action(
            locale::text("image_editor.rotate_left"),
            false,
            move || ed.transform(&tr("image_editor.rotate_left"), |i| i.rotate_ccw()),
        ))
        .child(action(
            locale::text("image_editor.rotate_right"),
            false,
            move || ed.transform(&tr("image_editor.rotate_right"), |i| i.rotate_cw()),
        ))
        .child(action(
            locale::text("image_editor.flip_h"),
            false,
            move || ed.transform(&tr("image_editor.flip_horizontal"), |i| i.flip_h()),
        ))
        .child(action(
            locale::text("image_editor.flip_v"),
            false,
            move || ed.transform(&tr("image_editor.flip_vertical"), |i| i.flip_v()),
        ))
        .child(ui::tabs::toolbar_divider())
        .child(action(
            locale::text("image_editor.zoom_out"),
            false,
            move || ed.zoom_by(1.0 / 1.25),
        ))
        .child(action(
            locale::text("image_editor.zoom_in"),
            false,
            move || ed.zoom_by(1.25),
        ))
        .child(action(locale::text("image_editor.fit"), false, move || {
            ed.fit()
        }))
}

/// The bar a pending crop shows: its size, Apply and Cancel.
fn crop_bar(ed: Editor) -> impl IntoElement {
    let pending = computed(move || ed.crop.get().is_some());
    row()
        .child(ui::text::muted(move || {
            locale::app_locale();
            match ed.crop.get() {
                Some(r) => t!("image_editor.crop_to", w = r.w, h = r.h).to_string(),
                None if ed.tool.get() == Tool::Crop => tr("image_editor.crop_hint"),
                None => String::new(),
            }
        }))
        .child(action(
            locale::text("image_editor.apply_crop"),
            move || !pending.get(),
            move || ed.apply_crop(),
        ))
        .child(action(
            locale::text("image_editor.cancel_crop"),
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
                    let zoom = (ed.zoom.get() * 100.0).round();
                    locale::app_locale();
                    t!("image_editor.readout", w = w, h = h, zoom = zoom).to_string()
                })),
        )
        .child(
            view()
                .test_id("editor-status")
                .child(ui::text::muted(move || ed.status.get())),
        )
}
