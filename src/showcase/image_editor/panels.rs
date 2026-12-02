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
    widgets::{action, panel, slider_row, switch, tr},
};
use crate::store::locale;
use crate::ui;
use rust_i18n::t;

/// The adjustment sliders and switches; they preview live and are baked
/// into the document by Apply.
pub(crate) fn adjustments(ed: Editor) -> impl IntoElement {
    let changed = computed(move || !ed.adjust().is_identity());
    panel(
        locale::text("image_editor.adjustments"),
        view()
            .gap_3()
            .child(slider_row(
                "Brightness",
                "image_editor.brightness",
                ed.brightness,
                -100.0,
                100.0,
            ))
            .child(slider_row(
                "Contrast",
                "image_editor.contrast",
                ed.contrast,
                -100.0,
                100.0,
            ))
            .child(slider_row(
                "Saturation",
                "image_editor.saturation",
                ed.saturation,
                -100.0,
                100.0,
            ))
            .child(slider_row("Blur", "image_editor.blur", ed.blur, 0.0, 8.0))
            .child(switch("Grayscale", "image_editor.grayscale", ed.grayscale))
            .child(switch("Sepia", "image_editor.sepia", ed.sepia))
            .child(switch("Invert", "image_editor.invert", ed.invert))
            .child(ui::layout::divider())
            .child(switch("Show before", "image_editor.show_before", ed.before))
            .child(
                view()
                    .test_id("editor-adjust")
                    .child(ui::text::muted(move || {
                        locale::app_locale();
                        let summary = ed.adjust().summary();
                        if ed.before.get() {
                            t!("image_editor.showing_before", summary = summary).to_string()
                        } else {
                            t!("image_editor.showing_after", summary = summary).to_string()
                        }
                    })),
            )
            .child(
                view()
                    .flex_row()
                    .gap_2()
                    .child(ui::button::button_with(
                        locale::text("image_editor.apply_adjustments"),
                        ui::button::ButtonVariant::Primary,
                        ui::button::ButtonSize::Small,
                        move || !changed.get(),
                        None,
                        move || ed.apply_adjust(),
                    ))
                    .child(action(
                        locale::text("image_editor.reset"),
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
        .on_press(move |_: &()| {
            ed.travel(&tr("image_editor.showing"), |h: &mut History| {
                h.jump(at.get_untracked())
            })
        })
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
        locale::text("image_editor.history"),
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
                locale::app_locale();
                t!(
                    "image_editor.steps_kept",
                    n = n,
                    limit = super::history::LIMIT
                )
                .to_string()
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
            let name = file.name.as_str();
            ed.commit(&t!("image_editor.step.open", name = name), img);
            ed.status
                .set(t!("image_editor.status.opened", name = name, w = w, h = h).to_string());
        }
        Err(why) => ed.status.set(
            t!(
                "image_editor.status.not_opened",
                name = file.name.as_str(),
                mime = file.mime.as_str(),
                why = why
            )
            .to_string(),
        ),
    }
}

/// Writes the baked document to `path` as a PNG.
fn save_to(img: &Image, path: &std::path::Path) -> String {
    let bytes = png::encode(img);
    match std::fs::write(path, &bytes) {
        Ok(()) => t!(
            "image_editor.status.saved",
            w = img.w,
            h = img.h,
            kb = bytes.len().div_ceil(1024),
            path = path.display()
        )
        .to_string(),
        Err(e) => t!("image_editor.status.not_saved", error = e).to_string(),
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
                None => ed.status.set(tr("image_editor.status.open_cancelled")),
            }
        });
    };
    let export = move || {
        let img = ed.baked();
        spawn(async move {
            let chosen = pick_save_path(
                SaveDialog::new()
                    .file_name("edited.png")
                    .title(tr("image_editor.export_png")),
            )
            .await;
            if !owner.is_live() {
                return;
            }
            ed.status.set(match chosen {
                Ok(Some(path)) => save_to(&img, &path),
                Ok(None) => tr("image_editor.status.export_cancelled"),
                Err(e) => t!("image_editor.status.no_save_dialog", error = e).to_string(),
            });
        });
    };
    let copy = move || {
        let summary = ed.history.with(|h| {
            let c = h.current();
            t!(
                "image_editor.copy_summary_text",
                w = c.w,
                h = c.h,
                edits = h.number(h.at()),
                adjust = ed.adjust().summary()
            )
            .to_string()
        });
        drop(set_clipboard(summary.clone()));
        ed.status
            .set(t!("image_editor.status.copied", summary = summary).to_string());
    };
    panel(
        locale::text("image_editor.file"),
        view()
            .gap_2()
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .child(action(locale::text("image_editor.open_image"), false, open))
                    .child(action(
                        locale::text("image_editor.export_png"),
                        false,
                        export,
                    ))
                    .child(action(
                        locale::text("image_editor.copy_summary"),
                        false,
                        copy,
                    ))
                    .child(action(
                        locale::text("image_editor.new_image"),
                        false,
                        move || {
                            ed.reset_adjust();
                            ed.commit(
                                &tr("image_editor.step.generated"),
                                Image::sample(super::state::SAMPLE.0, super::state::SAMPLE.1),
                            );
                        },
                    )),
            )
            .child(ui::text::muted(locale::text("image_editor.file_note"))),
    )
}
