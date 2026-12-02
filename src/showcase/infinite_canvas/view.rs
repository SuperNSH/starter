//! The infinite canvas page's layout: a slim toolbar over the board, with
//! the perf HUD, the selection editor and the minimap floating on it.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::board::board;
use super::content::Board;
use super::minimap::{frame_for, minimap};
use super::perf::{frames, hud, zoom_label};
use super::state::{Stage, Tool, ZOOM_STEP};
use crate::store::locale;
use crate::ui;
use crate::ui::button::{ButtonSize, ButtonVariant, button_with, icon_svg_button};
use crate::ui::icons::lucide;
use rust_i18n::t;

const MINUS: &str = lucide!(r#"<path d="M5 12h14"/>"#);
const PLUS: &str = lucide!(r#"<path d="M5 12h14"/><path d="M12 5v14"/>"#);
const FIT: &str = lucide!(
    r#"<path d="M8 3H5a2 2 0 0 0-2 2v3"/><path d="M21 8V5a2 2 0 0 0-2-2h-3"/><path d="M3 16v3a2 2 0 0 0 2 2h3"/><path d="M16 21h3a2 2 0 0 0 2-2v-3"/>"#
);
const HOME: &str = lucide!(
    r#"<circle cx="12" cy="12" r="10"/><path d="M22 12h-4"/><path d="M6 12H2"/><path d="M12 6V2"/><path d="M12 22v-4"/>"#
);
const ADD: &str = lucide!(
    r#"<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M8 12h8"/><path d="M12 8v8"/>"#
);
const TRASH: &str = lucide!(
    r#"<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>"#
);

/// A small quiet text action for the toolbar.
fn text_action(
    label: impl IntoReactive<SharedString>,
    on_press: impl Fn() + 'static,
) -> impl IntoElement {
    button_with(
        label,
        ButtonVariant::Ghost,
        ButtonSize::Small,
        false,
        None,
        on_press,
    )
}

/// The toolbar: field size, camera, tool, edit and explore groups. It
/// scrolls sideways where a phone is too narrow for it.
fn toolbar(stage: Stage) -> impl IntoElement {
    let camera = ui::tabs::toolbar_group_of([
        icon_svg_button(MINUS, "Zoom out", move || stage.zoom_by(1.0 / ZOOM_STEP)).into_element(),
        text(move || zoom_label(stage.camera.get().zoom))
            .test_id("ic-zoom")
            .text_xs()
            .min_w(px(40.0))
            .text_center()
            .font_family(ui::text::mono_family)
            .text_color(move || theme().foreground)
            .into_element(),
        icon_svg_button(PLUS, "Zoom in", move || stage.zoom_by(ZOOM_STEP)).into_element(),
        icon_svg_button(FIT, "Fit all", move || stage.fit()).into_element(),
        icon_svg_button(HOME, "Reset view", move || stage.reset()).into_element(),
    ]);
    let edit = ui::tabs::toolbar_group_of([
        icon_svg_button(ADD, "Add note", move || stage.add_centered()).into_element(),
        icon_svg_button(TRASH, "Delete selected", move || stage.delete_selection())
            .disabled(move || stage.selection.with(Vec::is_empty))
            .into_element(),
    ]);
    let explore = ui::tabs::toolbar_group_of([
        text_action(locale::text("infinite_canvas.random_note"), move || {
            stage.fly_to_random()
        })
        .into_element(),
        text_action(locale::text("infinite_canvas.next_cluster"), move || {
            stage.next_cluster()
        })
        .into_element(),
        ui::tabs::toggle("HUD", stage.hud, move |on| stage.hud.set(on)).into_element(),
    ]);
    let bar = ui::tabs::toolbar_bar([
        ui::tabs::tab_bar(
            move || stage.size_ix.get(),
            &["1k", "5k", "20k"],
            move |ix| stage.set_size(ix),
        )
        .into_element(),
        ui::tabs::toolbar_divider().into_element(),
        camera.into_element(),
        ui::tabs::toolbar_divider().into_element(),
        ui::tabs::tab_bar(
            move || usize::from(stage.tool.get() == Tool::Select),
            &["Pan", "Select"],
            move |ix| {
                stage
                    .tool
                    .set(if ix == 1 { Tool::Select } else { Tool::Pan })
            },
        )
        .into_element(),
        ui::tabs::toolbar_divider().into_element(),
        edit.into_element(),
        ui::tabs::toolbar_divider().into_element(),
        explore.into_element(),
    ]);
    scroll()
        .horizontal()
        .flex_none()
        .border_b_1()
        .border_color(move || theme().border)
        .bg(move || theme().background)
        .child(view().flex_row().px_3().py_1p5().child(bar))
}

/// The selection editor: the count, and the title of a single note.
fn editor(stage: Stage) -> impl IntoElement {
    let one = move || match stage.selection.with(|s| s.len()) {
        1 => stage.selection.with(|s| s.first().copied()),
        _ => None,
    };
    let title = move || {
        one()
            .and_then(|id| {
                stage
                    .board
                    .with(|b: &Board| b.get(id).map(|n| n.title.clone()))
            })
            .unwrap_or_default()
    };
    let heading = move || {
        locale::app_locale();
        match (stage.selection.with(Vec::len), one()) {
            (_, Some(id)) => t!("infinite_canvas.note_number", n = id + 1).to_string(),
            (n, None) => t!("infinite_canvas.notes_selected", n = n).to_string(),
        }
    };
    view()
        .test_id("ic-editor")
        .flex_col()
        .gap_2()
        .p_3()
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().card)
        .shadow_md()
        .child(
            view()
                .flex_row()
                .items_center()
                .justify_between()
                .gap_2()
                .child(
                    view()
                        .test_id("ic-selected")
                        .child(ui::text::label(heading)),
                )
                .child(button_with(
                    locale::text("infinite_canvas.delete"),
                    ButtonVariant::Ghost,
                    ButtonSize::Small,
                    false,
                    Some("Delete the selected notes"),
                    move || stage.delete_selection(),
                )),
        )
        .child(when(
            move || one().is_some(),
            move || {
                ui::field::field(
                    locale::text("infinite_canvas.title"),
                    ui::field::text_field_frame(locale::text("infinite_canvas.note_title")())
                        .test_id("ic-title")
                        .value(title)
                        .on_change(move |t: &str| stage.rename_selected(t)),
                )
            },
        ))
}

/// The hint the empty selection leaves room for, on pointer devices.
fn hint() -> impl IntoElement {
    view()
        .px_3()
        .py_1p5()
        .rounded(move || theme().radius)
        .bg(move || theme().card.opacity(0.9))
        .border_1()
        .border_color(move || theme().border)
        .child(ui::text::muted(locale::text("infinite_canvas.hint")))
}

/// The page.
pub fn infinite_canvas_page() -> impl IntoElement {
    let stage = Stage::new();
    let frames = frames(stage);
    let stats = computed(move || frames.with(|f| f.stats));
    let wide = computed(move || stage.view.get().0 >= 600.0);
    let nothing_selected = move || stage.selection.with(Vec::is_empty);
    // Overlays sit 12 points in; the editor leaves the minimap its corner.
    let editor_width = move || {
        let map = frame_for(stage.view.get().0).0;
        px((stage.view.get().0 - map - 36.0).clamp(160.0, 340.0))
    };
    view()
        .flex_1()
        .bg(move || theme().background)
        .child(toolbar(stage))
        .child(
            view()
                .flex_1()
                .overflow_hidden()
                .bg(move || theme().muted)
                .child(board(stage, frames))
                .child(when(
                    move || stage.hud.get(),
                    move || {
                        view()
                            .absolute()
                            .top(px(12.0))
                            .left(px(12.0))
                            .child(hud(stats, stage))
                    },
                ))
                .child(dynamic(move || {
                    let frame = frame_for(if wide.get() { 1024.0 } else { 390.0 });
                    view()
                        .absolute()
                        .bottom(px(12.0))
                        .right(px(12.0))
                        .child(minimap(stage, frame))
                }))
                .child(when(
                    move || !nothing_selected(),
                    move || {
                        view()
                            .absolute()
                            .bottom(px(12.0))
                            .left(px(12.0))
                            .w(editor_width)
                            .child(editor(stage))
                    },
                ))
                .child(when(
                    move || nothing_selected() && wide.get(),
                    move || {
                        view()
                            .absolute()
                            .bottom(px(12.0))
                            .left(px(12.0))
                            .max_w(editor_width)
                            .child(hint())
                    },
                )),
        )
}
