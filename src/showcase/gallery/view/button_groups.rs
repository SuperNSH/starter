//! Buttons that carry more: a split button with its menu, a dropdown
//! button, and button groups (a row, a column, and a single or multiple
//! selection).

use nsh_base::{button as base_button, menu};

use crate::store::locale::text as tr;

use super::basics::filled;
use super::*;

/// A joined row or column of buttons in one frame, divided by hairlines.
fn group_frame(vertical: bool) -> nsh_core::element::View {
    let frame = view()
        .self_start()
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().card)
        .overflow_hidden();
    if vertical {
        frame.flex_col()
    } else {
        frame.flex_row()
    }
}

fn hairline(vertical: bool) -> impl IntoElement {
    let line = view().bg(move || theme().border);
    if vertical {
        line.h(px(1.0)).w_full()
    } else {
        line.w(px(1.0)).self_stretch()
    }
}

/// One segment of a group: a ghost button, selected while `selected`.
fn segment(
    label: &'static str,
    selected: impl Fn() -> bool + 'static,
    on_press: impl Fn() + 'static,
) -> AnyElement {
    button::button_with(
        tr(label),
        button::ButtonVariant::Ghost,
        button::ButtonSize::Small,
        false,
        None,
        on_press,
    )
    .rounded(px(0.0))
    .selected(selected)
    .selected_style(|s| s.bg(move || theme().accent))
    .into_element()
}

fn joined<I: IntoElement>(vertical: bool, items: Vec<I>) -> impl IntoElement {
    let mut frame = group_frame(vertical);
    for (at, item) in items.into_iter().enumerate() {
        if at > 0 {
            frame = frame.child(hairline(vertical));
        }
        frame = frame.child(item);
    }
    frame
}

/// The menu half of a split button: a chevron that opens `items`.
fn menu_half(
    name: &'static str,
    items: impl IntoIterator<Item = impl IntoElement>,
) -> impl IntoElement {
    menu()
        .offset(px(4.0))
        .popup_style(popups::popup_surface)
        .backdrop_style(popups::popup_backdrop)
        .trigger(
            base_button()
                .on_press(|| ())
                .accessibility_label(name)
                .min_h(move || px(if is_desktop() { 28.0 } else { 44.0 }))
                .px_2()
                .items_center()
                .justify_center()
                .bg(move || theme().primary)
                .hover(|s| s.bg(move || theme().primary.opacity(0.88)))
                .focus(|s| {
                    s.outline(px(2.0))
                        .outline_offset(px(2.0))
                        .outline_color(move || theme().ring)
                })
                .child(
                    text("▾")
                        .text_xs()
                        .text_color(move || theme().primary_foreground),
                ),
        )
        .children(items)
}

const ALIGNS: [&str; 3] = [
    "gallery.button_groups.left",
    "gallery.button_groups.center",
    "gallery.button_groups.right",
];
const ALIGNED: [&str; 3] = [
    "gallery.button_groups.aligned_left",
    "gallery.button_groups.aligned_center",
    "gallery.button_groups.aligned_right",
];
const MARKS: [&str; 3] = [
    "gallery.button_groups.bold",
    "gallery.button_groups.italic",
    "gallery.button_groups.underline",
];

pub(super) fn button_groups_section() -> impl IntoElement {
    // The key of what the last press did: read in the current language.
    let last = signal("gallery.button_groups.did_nothing");
    let did = move |what: &'static str| move || last.set(what);
    let align = signal(0_usize);
    let marks = signal(vec![true, false, false]);
    let toggle_mark = move |at: usize| move || marks.update(|m| m[at] = !m[at]);
    let menu_entry = move |label: &'static str, what: &'static str| {
        popups::menu_entry(tr(label), did(what)).into_element()
    };
    let segments = |keys: [(&'static str, &'static str); 3]| {
        keys.into_iter()
            .map(|(label, what)| segment(label, || false, did(what)))
            .collect::<Vec<_>>()
    };
    layout::section(
        tr("gallery.button_groups.title"),
        view()
            .flex_col()
            .gap_4()
            .child(text::label(tr("gallery.button_groups.split")))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_3()
                    .child(
                        view()
                            .flex_row()
                            .self_start()
                            .rounded(move || theme().radius)
                            .overflow_hidden()
                            .child(
                                button::button_with(
                                    tr("gallery.button_groups.save"),
                                    button::ButtonVariant::Primary,
                                    button::ButtonSize::Medium,
                                    false,
                                    None,
                                    did("gallery.button_groups.did_save"),
                                )
                                .rounded(px(0.0)),
                            )
                            .child(
                                view()
                                    .w(px(1.0))
                                    .self_stretch()
                                    .bg(move || theme().primary_foreground.opacity(0.3)),
                            )
                            .child(menu_half(
                                "More save options",
                                [
                                    menu_entry(
                                        "gallery.button_groups.save_as_file",
                                        "gallery.button_groups.did_save_as_file",
                                    ),
                                    menu_entry(
                                        "gallery.button_groups.save_as_template",
                                        "gallery.button_groups.did_save_as_template",
                                    ),
                                ],
                            )),
                    )
                    .child(popups::dropdown_menu(
                        tr("gallery.button_groups.export"),
                        [
                            menu_entry(
                                "gallery.button_groups.export_csv",
                                "gallery.button_groups.did_export_csv",
                            ),
                            menu_entry(
                                "gallery.button_groups.export_pdf",
                                "gallery.button_groups.did_export_pdf",
                            ),
                        ],
                    )),
            )
            .child(text::muted(move || {
                filled(
                    "gallery.button_groups.last",
                    &[("action", tr(last.get())())],
                )
            }))
            .child(text::label(tr("gallery.button_groups.groups")))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_start()
                    .gap_4()
                    .child(joined(
                        false,
                        segments([
                            ("gallery.button_groups.day", "gallery.button_groups.did_day"),
                            (
                                "gallery.button_groups.week",
                                "gallery.button_groups.did_week",
                            ),
                            (
                                "gallery.button_groups.month",
                                "gallery.button_groups.did_month",
                            ),
                        ]),
                    ))
                    .child(joined(
                        true,
                        segments([
                            ("gallery.button_groups.top", "gallery.button_groups.did_top"),
                            (
                                "gallery.button_groups.middle",
                                "gallery.button_groups.did_middle",
                            ),
                            (
                                "gallery.button_groups.bottom",
                                "gallery.button_groups.did_bottom",
                            ),
                        ]),
                    )),
            )
            .child(text::label(tr("gallery.button_groups.selection")))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_4()
                    .child(joined(
                        false,
                        ALIGNS
                            .into_iter()
                            .enumerate()
                            .map(|(at, label)| {
                                segment(label, move || align.get() == at, move || align.set(at))
                            })
                            .collect(),
                    ))
                    .child(joined(
                        false,
                        MARKS
                            .into_iter()
                            .enumerate()
                            .map(|(at, label)| {
                                segment(label, move || marks.get()[at], toggle_mark(at))
                            })
                            .collect(),
                    )),
            )
            .child(text::muted(move || {
                let on: Vec<String> = MARKS
                    .into_iter()
                    .zip(marks.get())
                    .filter(|&(_, on)| on)
                    .map(|(name, _)| tr(name)())
                    .collect();
                let marks = if on.is_empty() {
                    tr("gallery.button_groups.none")()
                } else {
                    on.join(", ")
                };
                filled(
                    "gallery.button_groups.status",
                    &[("align", tr(ALIGNED[align.get()])()), ("marks", marks)],
                )
            })),
    )
}
