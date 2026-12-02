//! Buttons that carry more: a split button with its menu, a dropdown
//! button, and button groups (a row, a column, and a single or multiple
//! selection).

use nsh_base::{button as base_button, menu};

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
        label,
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

pub(super) fn button_groups_section() -> impl IntoElement {
    let last = signal(SharedString::from("Nothing yet"));
    let did = move |what: &'static str| move || last.set(what.into());
    let align = signal(0_usize);
    let marks = signal(vec![true, false, false]);
    let toggle_mark = move |at: usize| move || marks.update(|m| m[at] = !m[at]);
    layout::section(
        "Button menus and groups",
        view()
            .flex_col()
            .gap_4()
            .child(text::label("Split button"))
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
                                    "Save",
                                    button::ButtonVariant::Primary,
                                    button::ButtonSize::Medium,
                                    false,
                                    None,
                                    did("Saved the document"),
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
                                    popups::menu_entry(
                                        "Save as new file…",
                                        did("Saved as a new file"),
                                    )
                                    .into_element(),
                                    popups::menu_entry(
                                        "Save as template…",
                                        did("Saved as a template"),
                                    )
                                    .into_element(),
                                ],
                            )),
                    )
                    .child(popups::dropdown_menu(
                        "Export",
                        [
                            popups::menu_entry("Export all rows (.csv)", did("Exported as CSV"))
                                .into_element(),
                            popups::menu_entry("Download report (.pdf)", did("Exported as PDF"))
                                .into_element(),
                        ],
                    )),
            )
            .child(text::muted(move || format!("Last action: {}", last.get())))
            .child(text::label("Groups"))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_start()
                    .gap_4()
                    .child(joined(
                        false,
                        vec![
                            segment("Day", || false, did("Showed the day")),
                            segment("Week", || false, did("Showed the week")),
                            segment("Month", || false, did("Showed the month")),
                        ],
                    ))
                    .child(joined(
                        true,
                        vec![
                            segment("Top", || false, did("Aligned to the top")),
                            segment("Middle", || false, did("Aligned to the middle")),
                            segment("Bottom", || false, did("Aligned to the bottom")),
                        ],
                    )),
            )
            .child(text::label("Single and multiple selection"))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_4()
                    .child(joined(
                        false,
                        ["Left", "Center", "Right"]
                            .into_iter()
                            .enumerate()
                            .map(|(at, label)| {
                                segment(label, move || align.get() == at, move || align.set(at))
                            })
                            .collect(),
                    ))
                    .child(joined(
                        false,
                        ["Bold", "Italic", "Underline"]
                            .into_iter()
                            .enumerate()
                            .map(|(at, label)| {
                                segment(label, move || marks.get()[at], toggle_mark(at))
                            })
                            .collect(),
                    )),
            )
            .child(text::muted(move || {
                let on: Vec<&str> = ["Bold", "Italic", "Underline"]
                    .into_iter()
                    .zip(marks.get())
                    .filter_map(|(name, on)| on.then_some(name))
                    .collect();
                format!(
                    "Aligned {} · marks {}",
                    ["left", "center", "right"][align.get()],
                    if on.is_empty() {
                        "none".to_owned()
                    } else {
                        on.join(", ")
                    }
                )
            })),
    )
}
