//! The panels beside the stage: adjustments with a before/after switch,
//! the history list, and the file actions (open a PNG, export one, copy a
//! summary).

use nsh_base::{button as base_button, theme};
use nsh_core::{
    file_dialog::SaveDialog,
    geometry::DevicePixels,
    picker::{PickRequest, PickedFile},
    prelude::*,
};

use super::{
    doc::Image,
    history::History,
    jpeg, png,
    state::{Editor, OPEN_MAX},
    widgets::{action, panel, slider_row},
};
use crate::ui;

/// The adjustment sliders and switches; they preview live and are baked
/// into the document by Apply.
pub(crate) fn adjustments(ed: Editor) -> impl IntoElement {
    let changed = computed(move || !ed.adjust().is_identity());
    panel(
        "Adjustments",
        view()
            .gap_3()
            .child(slider_row("Brightness", ed.brightness, -100.0, 100.0))
            .child(slider_row("Contrast", ed.contrast, -100.0, 100.0))
            .child(slider_row("Saturation", ed.saturation, -100.0, 100.0))
            .child(slider_row("Blur", ed.blur, 0.0, 8.0))
            .child(ui::controls::switch_row("Grayscale", ed.grayscale))
            .child(ui::controls::switch_row("Sepia", ed.sepia))
            .child(ui::controls::switch_row("Invert", ed.invert))
            .child(ui::layout::divider())
            .child(ui::controls::switch_row("Show before", ed.before))
            .child(
                view()
                    .test_id("editor-adjust")
                    .child(ui::text::muted(move || {
                        let view = if ed.before.get() { "before" } else { "after" };
                        format!("Showing {view} · {}", ed.adjust().summary())
                    })),
            )
            .child(
                view()
                    .flex_row()
                    .gap_2()
                    .child(ui::button::button_with(
                        "Apply adjustments",
                        ui::button::ButtonVariant::Primary,
                        ui::button::ButtonSize::Small,
                        move || !changed.get(),
                        None,
                        move || ed.apply_adjust(),
                    ))
                    .child(action(
                        "Reset",
                        move || !changed.get(),
                        move || ed.reset_adjust(),
                    )),
            ),
    )
}

/// One history row: its number and name, the current one selected.
fn history_row(
    ed: Editor,
    entry: ReadSignal<(usize, String, bool)>,
    at: ReadSignal<usize>,
) -> impl IntoElement {
    base_button()
        .selected(move || entry.with(|e| e.2))
        .on_press(move |_: &()| ed.travel("Showing", |h: &mut History| h.jump(at.get_untracked())))
        .flex_row()
        .gap_2()
        .px_2()
        .py_1()
        .rounded_sm()
        .hover(|s| s.bg(move || theme().accent))
        .selected_style(|s| s.bg(move || theme().accent))
        .focus(|s| {
            s.outline(px(2.0))
                .outline_offset(px(1.0))
                .outline_color(move || theme().ring)
        })
        .child(
            text(move || entry.with(|e| format!("{}", e.0)))
                .text_sm()
                .tabular_nums()
                .text_color(move || theme().muted_foreground),
        )
        .child(
            text(move || entry.with(|e| e.1.clone()))
                .text_sm()
                .number_of_lines(1)
                .text_color(move || {
                    if entry.with(|e| e.2) {
                        theme().foreground
                    } else {
                        theme().muted_foreground
                    }
                }),
        )
}

/// The history: every kept step, newest last; pressing one goes back (or
/// forward) to it.
pub(crate) fn history(ed: Editor) -> impl IntoElement {
    let rows = computed(move || {
        ed.history.with(|h| {
            h.entries()
                .iter()
                .enumerate()
                .map(|(i, e)| (h.number(i), e.label.clone(), i == h.at()))
                .collect::<Vec<_>>()
        })
    });
    panel(
        "History",
        view()
            .gap_1()
            .test_id("editor-history")
            .child(each(
                rows,
                |r| r.0,
                move |entry, at| history_row(ed, entry, at),
            ))
            .child(ui::text::muted(move || {
                let n = ed.history.with(|h| h.entries().len());
                format!("{n} of {} steps kept", super::history::LIMIT)
            })),
    )
}

/// What opening `file` does: a PNG or a JPEG becomes the document,
/// anything else says why it cannot open.
fn open_file(ed: Editor, file: PickedFile) {
    let bytes = file.data.bytes();
    let decoded = if jpeg::sniff(bytes) {
        jpeg::decode(bytes)
    } else {
        png::decode(bytes).map_err(|why| match why {
            "not a PNG" => "not a PNG or JPEG",
            why => why,
        })
    };
    match decoded {
        Ok(img) => {
            let img = img.fit_within(OPEN_MAX);
            let (w, h) = (img.w, img.h);
            ed.reset_adjust();
            ed.crop.set(None);
            ed.commit(&format!("Open {}", file.name), img);
            ed.status.set(format!("Opened {} · {w} × {h}", file.name));
        }
        Err(why) => ed.status.set(format!(
            "{} ({}) did not open: {why}. PNG and JPEG files open here.",
            file.name, file.mime
        )),
    }
}

/// Writes the baked document to `path` as a PNG.
fn save_to(img: &Image, path: &std::path::Path) -> String {
    let bytes = png::encode(img);
    match std::fs::write(path, &bytes) {
        Ok(()) => format!(
            "Saved {} × {} PNG ({} KB) to {}",
            img.w,
            img.h,
            bytes.len().div_ceil(1024),
            path.display()
        ),
        Err(e) => format!("Could not save: {e}"),
    }
}

/// Open, export and copy, with the result in the status line.
pub(crate) fn file(ed: Editor) -> impl IntoElement {
    let owner = Owner::current();
    let open = move || {
        spawn(async move {
            let mut request = PickRequest::new(false, 1);
            request.max_dimension = Some(DevicePixels(OPEN_MAX as i32));
            let picked = pick_images(request).await;
            if !owner.is_live() {
                return;
            }
            match picked.into_iter().next() {
                Some(file) => open_file(ed, file),
                None => ed.status.set("Open cancelled".to_owned()),
            }
        });
    };
    let export = move || {
        let img = ed.baked();
        spawn(async move {
            let chosen = pick_save_path(
                SaveDialog::new()
                    .file_name("edited.png")
                    .title("Export PNG"),
            )
            .await;
            if !owner.is_live() {
                return;
            }
            ed.status.set(match chosen {
                Ok(Some(path)) => save_to(&img, &path),
                Ok(None) => "Export cancelled".to_owned(),
                Err(e) => format!("Export needs a save dialog, which this platform lacks ({e})"),
            });
        });
    };
    let copy = move || {
        let summary = ed.history.with(|h| {
            let c = h.current();
            format!(
                "Image {} × {} px, {} edits, adjustments: {}",
                c.w,
                c.h,
                h.number(h.at()),
                ed.adjust().summary()
            )
        });
        drop(set_clipboard(summary.clone()));
        ed.status.set(format!("Copied: {summary}"));
    };
    panel(
        "File",
        view()
            .gap_2()
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .child(action("Open image", false, open))
                    .child(action("Export PNG", false, export))
                    .child(action("Copy summary", false, copy))
                    .child(action("New image", false, move || {
                        ed.reset_adjust();
                        ed.commit("Generated image", Image::sample(super::state::SAMPLE.0, super::state::SAMPLE.1));
                    })),
            )
            .child(ui::text::muted(
                "Opens PNGs and JPEGs from the photo picker; exports the adjusted image through the save dialog.",
            )),
    )
}
