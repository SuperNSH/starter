//! The local user's controls: the tool row with undo and zoom, the
//! board's status line, and the inspector for the selected object.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::super::model::{Change, Field, Item, Kind};
use super::super::session::{Session, Tool};
use super::{object_tint, readout};
use crate::ui::button::{ButtonSize, ButtonVariant, button_with, choice_button, icon_button};
use crate::ui::{field, layout, text};

/// What screen readers hear for each tool (and what tests press).
const TOOL_NAMES: [&str; 8] = [
    "Select tool",
    "Move tool",
    "Note tool",
    "Rect tool",
    "Ellipse tool",
    "Pen tool",
    "Connect tool",
    "Delete tool",
];

const COLOR_NAMES: [&str; 5] = ["Color 1", "Color 2", "Color 3", "Color 4", "Color 5"];

const ZOOM: (f32, f32) = (0.4, 2.0);

fn zoom_by(session: Signal<Session>, factor: f32) {
    session.update(|s| s.zoom = (s.zoom * factor).clamp(ZOOM.0, ZOOM.1));
}

/// The tool row: the tools, then undo, zoom and the view's reset.
pub(super) fn tools(session: Signal<Session>) -> impl IntoElement {
    let tool = computed(move || session.with(|s| s.tool));
    let depth = computed(move || session.with(Session::undo_depth));
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap_2()
        .children(Tool::ALL.iter().enumerate().map(move |(at, &t)| {
            choice_button(
                t.name(),
                TOOL_NAMES[at],
                move || tool.get() == t,
                false,
                move || session.update(|s| s.tool = t),
            )
        }))
        .child(view().flex_1())
        .child(button_with(
            move || format!("Undo ({})", depth.get()),
            ButtonVariant::Outline,
            ButtonSize::Small,
            move || depth.get() == 0,
            Some("Undo"),
            move || session.update(Session::undo),
        ))
        .child(icon_button("−", "Zoom out", move || {
            zoom_by(session, 0.8)
        }))
        .child(icon_button("+", "Zoom in", move || zoom_by(session, 1.25)))
        .child(button_with(
            "Reset view",
            ButtonVariant::Ghost,
            ButtonSize::Small,
            false,
            None,
            move || {
                session.update(|s| {
                    s.follow = None;
                    s.camera = (0.0, 0.0);
                    s.zoom = 0.8;
                })
            },
        ))
}

fn item_label(i: &Item) -> String {
    if i.text.is_empty() {
        i.kind.name().to_owned()
    } else {
        format!("{} “{}”", i.kind.name(), i.text)
    }
}

/// The board's status: how much is on it, the tool, the view, and what is
/// selected.
pub(super) fn status(session: Signal<Session>) -> impl IntoElement {
    let line = computed(move || {
        session.with(|s| {
            let count = s.me().items().len();
            let (x, y) = s.camera;
            format!(
                "{count} objects · {} tool · view {}, {} at {}%",
                s.tool.name(),
                x.round() as i32,
                y.round() as i32,
                (s.zoom * 100.0).round() as i32
            )
        })
    });
    let selection = computed(move || {
        session.with(|s| match s.selected.and_then(|id| s.me().item(id)) {
            Some(i) => format!(
                "selected: {} at {}, {}",
                item_label(&i),
                i.pos.0.round() as i32,
                i.pos.1.round() as i32
            ),
            None => "selected: none".to_owned(),
        })
    });
    view()
        .flex_col()
        .gap_1()
        .child(readout("mu-status", move || line.get()))
        .child(readout("mu-selection", move || selection.get()))
        .child(readout("mu-notice", move || {
            session.with(|s| s.notice.clone().unwrap_or_default())
        }))
}

/// The selected object's editor: a note's text, the color, delete.
pub(super) fn inspector(session: Signal<Session>) -> impl IntoElement {
    let selected = computed(move || session.with(|s| s.selected.and_then(|id| s.me().item(id))));
    let selected_id = computed(move || selected.with(|i| i.as_ref().map(|i| i.id)));
    let is_note =
        computed(move || selected.with(|i| i.as_ref().is_some_and(|i| i.kind == Kind::Note)));
    let draft = signal(String::new());
    // A new selection loads its text; a peer's later edit does not
    // overwrite what the user is typing.
    effect(move || {
        if selected_id.get().is_some() {
            draft.set(
                selected.with_untracked(|i| i.as_ref().map(|i| i.text.clone()).unwrap_or_default()),
            );
        }
    });
    let edit = move |change: Change| {
        if let Some(id) = selected_id.get_untracked() {
            session.update(|s| {
                s.act(Some(id), change);
            });
        }
    };
    let resize = move |factor: f32| {
        if let Some((w, h)) = selected.with_untracked(|i| i.as_ref().map(|i| i.size)) {
            edit(Change::Set(Field::Size(w * factor, h * factor)));
        }
    };
    when(
        move || selected_id.get().is_some(),
        move || {
            layout::card()
                .test_id("mu-inspector")
                .child(text::label("Selected object"))
                .child(when(is_note, move || {
                    view()
                        .flex_row()
                        .flex_wrap()
                        .gap_2()
                        .items_center()
                        .child(field::text_field(draft, "Note text").flex_1().min_w(px(160.0)))
                        .child(button_with(
                            "Apply text",
                            ButtonVariant::Secondary,
                            ButtonSize::Small,
                            false,
                            None,
                            move || edit(Change::Set(Field::Text(draft.get_untracked()))),
                        ))
                }))
                .child(
                    view()
                        .flex_row()
                        .flex_wrap()
                        .gap_2()
                        .items_center()
                        .children((0..5u8).map(move |c| {
                            let current = move || selected.with(|i| i.as_ref().map(|i| i.color)) == Some(c);
                            choice_button("", COLOR_NAMES[c as usize], current, false, move || {
                                edit(Change::Set(Field::Color(c)))
                            })
                            .child(view().size(px(16.0)).rounded_full().bg(move || object_tint(c)))
                        }))
                        .child(view().flex_1())
                        .child(button_with(
                            "Smaller",
                            ButtonVariant::Ghost,
                            ButtonSize::Small,
                            false,
                            None,
                            move || resize(0.8),
                        ))
                        .child(button_with(
                            "Larger",
                            ButtonVariant::Ghost,
                            ButtonSize::Small,
                            false,
                            None,
                            move || resize(1.25),
                        ))
                        .child(button_with(
                            "Delete",
                            ButtonVariant::Danger,
                            ButtonSize::Small,
                            false,
                            Some("Delete selected"),
                            move || {
                                edit(Change::Set(Field::Deleted(true)));
                                session.update(|s| s.selected = None);
                            },
                        )),
                )
                .child(text::muted(
                    "Each change is one op: it applies here at once and reaches the peers after the network's latency.",
                ))
                .into_element()
        },
    )
    .otherwise(|| {
        text(move || "Pick the Select tool and tap an object to edit it.")
            .text_sm()
            .text_color(move || theme().muted_foreground)
            .into_element()
    })
}
