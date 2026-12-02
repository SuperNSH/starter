//! The widget board: the widgets in their saved order and sizes, an edit
//! mode that moves, resizes and removes them, and the catalog that adds
//! the ones not on the board.

use nsh_base::{button, theme};
use nsh_core::{element::IntoProp, prelude::*};

use super::catalog::{Board, WidgetKind, WidgetSize};
use super::clock::clock_widget;
use super::controls::words;
use super::view::System;
use super::widgets::{Meter, battery_widget, calendar_widget, metric_widget, weather_widget};
use crate::store::locale;
use crate::ui::button::{ButtonSize, ButtonVariant, button_with, choice_button};
use rust_i18n::t;

/// A small labelled action, named `name` for screen readers and tests:
/// built here because `ui::button` names are `&'static str` and these
/// carry the widget's name.
fn chip(
    label: &'static str,
    name: String,
    selected: impl Fn() -> bool + 'static,
    on_press: impl Fn() + 'static,
) -> impl IntoElement {
    button()
        .accessibility_label(name)
        .selected(Prop::bind(selected).into_prop())
        .on_press(move |_: &()| on_press())
        .min_w(move || if is_desktop() { px(24.0) } else { px(36.0) })
        .min_h(move || if is_desktop() { px(24.0) } else { px(36.0) })
        .px_1p5()
        .items_center()
        .justify_center()
        .rounded_sm()
        .border_1()
        .border_color(move || theme().border)
        .hover(|s| s.bg(move || theme().accent))
        .active(|s| s.opacity(0.7))
        .selected_style(|s| {
            s.bg(move || theme().accent)
                .border_color(move || theme().primary)
        })
        .focus(|s| {
            s.outline(px(2.0))
                .outline_offset(px(1.0))
                .outline_color(move || theme().ring)
        })
        .child(
            text(move || words(label))
                .text_xs()
                .font_weight(FontWeight::MEDIUM)
                .text_color(move || theme().foreground),
        )
}

/// A widget's edit controls: move, size and remove.
fn edit_bar(sys: System, kind: WidgetKind) -> impl IntoElement {
    let title = kind.title();
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap_1()
        .child(chip(
            "←",
            format!("Move {title} earlier"),
            || false,
            move || {
                sys.edit_board(|b| {
                    b.move_by(kind, -1);
                })
            },
        ))
        .child(chip(
            "→",
            format!("Move {title} later"),
            || false,
            move || {
                sys.edit_board(|b| {
                    b.move_by(kind, 1);
                })
            },
        ))
        .child(view().w(px(4.0)))
        .children(WidgetSize::ALL.map(|size| {
            chip(
                size.label(),
                format!("{title} size {}", size.label()),
                move || sys.board.with(|b| b.size_of(kind)) == size,
                move || sys.edit_board(|b| b.resize(kind, size)),
            )
        }))
        .child(view().flex_1())
        .child(chip(
            "system.board.remove",
            format!("Remove {title}"),
            || false,
            move || sys.edit_board(|b| b.remove(kind)),
        ))
}

/// The widget's own content.
fn content(
    sys: System,
    kind: WidgetKind,
    size: impl Fn() -> WidgetSize + Copy + 'static,
) -> AnyElement {
    match kind {
        WidgetKind::Clock => clock_widget(sys.now_ms, size).into_element(),
        WidgetKind::Battery => battery_widget(sys, size).into_element(),
        WidgetKind::Cpu => metric_widget(sys, Meter::Cpu, size).into_element(),
        WidgetKind::Memory => metric_widget(sys, Meter::Memory, size).into_element(),
        WidgetKind::Network => metric_widget(sys, Meter::Network, size).into_element(),
        WidgetKind::Weather => weather_widget(sys, size).into_element(),
        WidgetKind::Calendar => calendar_widget(sys, size).into_element(),
    }
}

/// One widget in its frame: S is one column, M two, L the full width.
fn widget(sys: System, kind: WidgetKind, editing: Signal<bool>) -> impl IntoElement {
    let size = move || sys.board.with(|b| b.size_of(kind));
    view()
        .test_id(&format!("system-widget-{}", kind.slug()))
        .w(move || match size() {
            WidgetSize::S => Length::from(px(164.0)),
            WidgetSize::M => Length::from(px(340.0)),
            WidgetSize::L => Length::from(relative(1.0)),
        })
        .min_h(move || {
            if size() == WidgetSize::L {
                px(240.0)
            } else {
                px(168.0)
            }
        })
        .flex_col()
        .gap_2()
        .p_3()
        .rounded_lg()
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().card)
        .child(
            text(locale::text(kind.title_key()))
                .text_xs()
                .font_weight(FontWeight::MEDIUM)
                .text_color(move || theme().muted_foreground),
        )
        .child(content(sys, kind, size))
        .child(when(editing, move || edit_bar(sys, kind)))
}

/// The catalog: an Add button per kind not on the board.
fn catalog(sys: System) -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap_2()
        .child(
            text(move || {
                if sys.board.with(|b| b.missing().is_empty()) {
                    locale::text("system.board.all_added")()
                } else {
                    locale::text("system.board.add")()
                }
            })
            .text_sm()
            .text_color(move || theme().muted_foreground),
        )
        .children(WidgetKind::ALL.map(|kind| {
            when(
                move || !sys.board.with(|b| b.contains(kind)),
                move || {
                    chip(
                        kind.title_key(),
                        format!("Add {}", kind.title()),
                        || false,
                        move || {
                            sys.edit_board(|b| {
                                b.add(kind);
                            })
                        },
                    )
                },
            )
        }))
}

/// The board, its edit switch and its catalog.
pub(crate) fn widget_board(sys: System) -> impl IntoElement {
    let editing = signal(false);
    view()
        .flex_col()
        .gap_3()
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_2()
                .child(choice_button(
                    move || {
                        if editing.get() {
                            locale::text("system.board.done")()
                        } else {
                            locale::text("system.board.edit")()
                        }
                    },
                    "Edit widgets",
                    editing,
                    false,
                    move || editing.update(|e| *e = !*e),
                ))
                .child(button_with(
                    locale::text("system.board.reset"),
                    ButtonVariant::Ghost,
                    ButtonSize::Small,
                    false,
                    None,
                    move || sys.edit_board(|b| *b = Board::default()),
                ))
                .child(view().flex_1())
                .child(
                    text(move || {
                        locale::app_locale();
                        let n = sys.board.with(|b| b.widgets.len());
                        t!("system.board.count", n = n).to_string()
                    })
                    .text_xs()
                    .tabular_nums()
                    .test_id("system-widget-count")
                    .text_color(move || theme().muted_foreground),
                ),
        )
        .child(catalog(sys))
        .child(view().flex_row().flex_wrap().gap_3().child(each(
            move || {
                sys.board
                    .with(|b| b.widgets.iter().map(|w| w.kind).collect::<Vec<_>>())
            },
            |kind| *kind,
            move |kind: ReadSignal<WidgetKind>, _: ReadSignal<usize>| {
                widget(sys, kind.get_untracked(), editing)
            },
        )))
        .child(
            text(move || {
                let order = sys.board.with(|b| {
                    b.widgets
                        .iter()
                        .map(|w| {
                            format!("{} {}", locale::text(w.kind.title_key())(), w.size.label())
                        })
                        .collect::<Vec<_>>()
                        .join(", ")
                });
                format!("{} {order}", locale::text("system.board.order")())
            })
            .text_xs()
            .test_id("system-widget-order")
            .text_color(move || theme().muted_foreground),
        )
}
