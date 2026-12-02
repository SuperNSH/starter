//! The orders table: headers that sort (a press on the same one flips the
//! direction), a page of rows that open the detail sheet, and the pager.
//! Narrow widths keep the identifying columns only.

use nsh_base::{button, theme};
use nsh_core::{keymap::When, prelude::*};
// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use super::model::{self, Order, SortKey, Status};
use super::state::{Density, PAGE_SIZE, Workspace, order};
use crate::store::locale;
use crate::ui::{self, button::ButtonSize, button::ButtonVariant, layout::BadgeTone};

/// Below this width the table drops its secondary columns.
const WIDE: f32 = 640.0;

/// A column: its sort key, title (English, for its sort button's
/// accessible name), the title's translation key, width (`None` grows)
/// and whether it shows on narrow widths.
struct Column {
    key: SortKey,
    title: &'static str,
    label: &'static str,
    width: Option<f32>,
    narrow: bool,
    numeric: bool,
}

const COLUMNS: [Column; 7] = [
    Column {
        key: SortKey::Order,
        title: "Order",
        label: "analytics.column.order",
        width: Some(76.0),
        narrow: true,
        numeric: false,
    },
    Column {
        key: SortKey::Date,
        title: "Date",
        label: "analytics.column.date",
        width: Some(72.0),
        narrow: false,
        numeric: false,
    },
    Column {
        key: SortKey::Customer,
        title: "Customer",
        label: "analytics.column.customer",
        width: None,
        narrow: true,
        numeric: false,
    },
    Column {
        key: SortKey::Region,
        title: "Region",
        label: "analytics.column.region",
        width: Some(120.0),
        narrow: false,
        numeric: false,
    },
    Column {
        key: SortKey::Channel,
        title: "Channel",
        label: "analytics.column.channel",
        width: Some(80.0),
        narrow: false,
        numeric: false,
    },
    Column {
        key: SortKey::Amount,
        title: "Amount",
        label: "analytics.column.amount",
        width: Some(100.0),
        narrow: true,
        numeric: true,
    },
    Column {
        key: SortKey::Status,
        title: "Status",
        label: "analytics.column.status",
        width: Some(92.0),
        narrow: false,
        numeric: false,
    },
];

/// A cell's frame: a fixed width, or the rest of the row.
fn cell(column: &Column) -> View {
    let frame = view().flex_row().items_center().px_2();
    let frame = match column.width {
        Some(width) => frame.w(px(width)),
        None => frame.flex_1().min_w(px(96.0)),
    };
    if column.numeric {
        frame.justify_end()
    } else {
        frame
    }
}

/// The text of `order` in `key`'s column.
fn value(order: &Order, key: SortKey) -> String {
    match key {
        SortKey::Order => format!("#{}", order.id),
        SortKey::Date => order.date().format("%b %-d").to_string(),
        SortKey::Customer => order.customer.to_owned(),
        SortKey::Region => order.region_name().to_owned(),
        SortKey::Channel => order.channel_name().to_owned(),
        SortKey::Amount => model::cents(order.cents),
        SortKey::Status => status_label(order.status),
    }
}

/// A status in words, translated (the CSV keeps `Status::label`).
fn status_label(status: Status) -> String {
    locale::text(match status {
        Status::Paid => "analytics.status.paid",
        Status::Pending => "analytics.status.pending",
        Status::Refunded => "analytics.status.refunded",
    })()
}

/// A status as a badge: the tone carries meaning, the word says it too.
pub fn status_badge(status: Status) -> impl IntoElement {
    let tone = match status {
        Status::Paid => BadgeTone::Success,
        Status::Pending => BadgeTone::Warning,
        Status::Refunded => BadgeTone::Danger,
    };
    ui::layout::badge(move || status_label(status), tone)
}

/// A header cell: a button that sorts by its column.
fn header_cell(ws: Workspace, column: &'static Column) -> impl IntoElement {
    let sorted = move || ws.sort.with(|s| s.key == column.key);
    let arrow = move || match ws.sort.get() {
        s if s.key != column.key => "",
        s if s.ascending => " ↑",
        _ => " ↓",
    };
    cell(column).child(
        button()
            .on_press(move || ws.sort.update(|s| *s = s.pressed(column.key)))
            .accessibility_label(format!("Sort by {}", column.title))
            .selected(sorted)
            .py_2()
            .rounded_sm()
            .hover(|s| s.opacity(0.8))
            .focus(|s| s.outline(px(2.0)).outline_color(move || theme().ring))
            .child(
                text(move || format!("{}{}", locale::text(column.label)(), arrow()))
                    .text_xs()
                    .font_weight(FontWeight::MEDIUM)
                    .text_color(move || {
                        if sorted() {
                            theme().foreground
                        } else {
                            theme().muted_foreground
                        }
                    }),
            ),
    )
}

/// The columns the width allows.
fn shown(wide: Signal<bool>) -> impl Fn() -> Vec<usize> + Copy {
    move || {
        let wide = wide.get();
        (0..COLUMNS.len())
            .filter(|at| wide || COLUMNS[*at].narrow)
            .collect()
    }
}

/// One order's row; a press opens its sheet.
fn row(ws: Workspace, id: u32, wide: Signal<bool>) -> impl IntoElement {
    let Some(order) = order(id) else {
        return view().into_element();
    };
    let highlighted = move || ws.highlighted() == Some(id);
    button()
        .on_press(move || ws.open(id))
        .accessibility_label(format!("Order {id}"))
        .selected(highlighted)
        .flex_row()
        .items_center()
        .min_h(move || px(ws.density.get().row_height()))
        .border_t_1()
        .border_color(move || theme().border)
        .bg(move || {
            if highlighted() {
                theme().accent
            } else {
                theme().card
            }
        })
        .hover(|s| s.bg(move || theme().accent))
        .active(|s| s.bg(move || theme().accent))
        .focus(|s| s.bg(move || theme().accent))
        .child(dynamic(move || {
            shown(wide)()
                .into_iter()
                .map(|at| {
                    let column = &COLUMNS[at];
                    let frame = cell(column);
                    if column.key == SortKey::Status {
                        return frame.child(status_badge(order.status)).into_element();
                    }
                    frame
                        .child(
                            text(move || value(order, column.key))
                                .text_size(move || match ws.density.get() {
                                    Density::Compact => px(12.0),
                                    Density::Comfortable => px(14.0),
                                })
                                .number_of_lines(1)
                                .tabular_nums()
                                .text_color(move || theme().card_foreground),
                        )
                        .into_element()
                })
                .collect::<Vec<_>>()
        }))
        .into_element()
}

/// "Showing 1–8 of 214" and the page buttons.
fn pager(ws: Workspace) -> impl IntoElement {
    let first = move || ws.page.get() == 0;
    let last = move || ws.page.get() + 1 >= ws.pages();
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .justify_between()
        .gap_2()
        .pt_3()
        .child(
            text(move || {
                let total = ws.rows.with(|r| r.len());
                let start = (ws.page.get() * PAGE_SIZE + 1).min(total);
                let end = ((ws.page.get() + 1) * PAGE_SIZE).min(total);
                locale::app_locale();
                t!(
                    "analytics.table.showing",
                    start = start,
                    end = end,
                    total = model::thousands(total as u64)
                )
                .to_string()
            })
            .text_xs()
            .tabular_nums()
            .text_color(move || theme().muted_foreground),
        )
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_2()
                .child(ui::button::button_with(
                    locale::text("analytics.table.previous"),
                    ButtonVariant::Outline,
                    ButtonSize::Small,
                    first,
                    Some("Previous page"),
                    move || ws.page.update(|p| *p = p.saturating_sub(1)),
                ))
                .child(
                    text(move || {
                        let (page, pages) = (ws.page.get() + 1, ws.pages());
                        locale::app_locale();
                        t!("analytics.table.page", page = page, pages = pages).to_string()
                    })
                    .text_xs()
                    .tabular_nums()
                    .text_color(move || theme().muted_foreground),
                )
                .child(ui::button::button_with(
                    locale::text("analytics.table.next"),
                    ButtonVariant::Outline,
                    ButtonSize::Small,
                    last,
                    Some("Next page"),
                    move || {
                        if ws.page.get_untracked() + 1 < ws.pages() {
                            ws.page.update(|p| *p += 1);
                        }
                    },
                )),
        )
}

/// The keys of the focused table: the arrows move the highlight (a page at a
/// time with Page Up / Down), Return opens its sheet, Escape drops it.
const KEYS: [(&str, isize); 6] = [
    ("up", -1),
    ("down", 1),
    ("pageup", -(PAGE_SIZE as isize)),
    ("pagedown", PAGE_SIZE as isize),
    ("home", isize::MIN / 2),
    ("end", isize::MAX / 2),
];

/// Binds the table's keys while the focus is inside it, as a focused data
/// table takes them; a text field elsewhere keeps its own arrows.
fn bind_keys(ws: Workspace, focused: Signal<bool>) {
    let options = || KeyOptions {
        when: When::NotEditing,
        for_focus: true,
        ..Default::default()
    };
    effect(move || {
        if !focused.get() {
            return;
        }
        for (key, delta) in KEYS {
            on_key_with(
                key,
                KeyOptions {
                    repeat: true,
                    ..options()
                },
                move |_| ws.step(delta),
            );
        }
        on_key_with("enter", options(), move |_| ws.open_highlighted());
        on_key_with("escape", options(), move |_| ws.cursor.set(None));
    });
}

/// The Compact / Comfortable switch of the rows' height, rebuilt in a new
/// language.
fn density_switch(ws: Workspace) -> impl IntoElement {
    dynamic(move || {
        ui::tabs::tab_bar(
            move || {
                Density::ALL
                    .iter()
                    .position(|d| *d == ws.density.get())
                    .unwrap_or(1)
            },
            locale::static_labels(&["analytics.table.compact", "analytics.table.comfortable"]),
            move |at| ws.density.set(Density::ALL[at]),
        )
        .into_element()
    })
}

/// The table card.
pub fn orders_table(ws: Workspace) -> impl IntoElement {
    let wide = signal(true);
    let focused = signal(false);
    let body = element_ref();
    body.on_focus_in(move || focused.set(true));
    body.on_focus_out(move || focused.set(false));
    bind_keys(ws, focused);
    // A closed sheet hands the keyboard back to the table, on the row it showed.
    effect(move || {
        if !ws.sheet_open.get() && ws.cursor.get_untracked().is_some() {
            body.focus();
        }
    });
    ui::layout::card()
        .gap_0()
        .on_layout(move |frame: &Bounds<Points>| wide.set(frame.size.width.0 >= WIDE))
        .child(
            view()
                .flex_row()
                .items_center()
                .justify_between()
                .pb_2()
                .child(ui::text::section_title(locale::text(
                    "analytics.table.title",
                )))
                .child(
                    view()
                        .flex_row()
                        .items_center()
                        .gap_3()
                        .child(
                            text(move || {
                                let copied = ws.copied.get();
                                locale::app_locale();
                                copied
                                    .map(|n| t!("analytics.table.copied", n = n).to_string())
                                    .unwrap_or_default()
                            })
                            .text_xs()
                            .text_color(move || theme().muted_foreground),
                        )
                        .child(density_switch(ws)),
                ),
        )
        .child(view().flex_row().child(dynamic(move || {
            shown(wide)()
                .into_iter()
                .map(|at| header_cell(ws, &COLUMNS[at]).into_element())
                .collect::<Vec<_>>()
        })))
        .child(
            view()
                .test_id("analytics-rows")
                .label("Orders, arrow keys move, Return opens")
                .element_ref(&body)
                .focusable(true)
                .focus(|s| s.outline(px(2.0)).outline_color(move || theme().ring))
                .child(each(
                    move || ws.page_rows(),
                    |id: &u32| *id,
                    move |id: ReadSignal<u32>, _| row(ws, id.get_untracked(), wide),
                )),
        )
        .child(pager(ws))
}

/// The table's shape while it loads.
pub fn table_skeleton() -> impl IntoElement {
    ui::layout::card()
        .child(view().w(px(96.0)).child(ui::layout::skeleton()))
        .children((0..PAGE_SIZE).map(|_| ui::layout::skeleton_of(28.0)))
}
