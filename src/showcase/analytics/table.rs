//! The orders table: headers that sort (a press on the same one flips the
//! direction), a page of rows that open the detail sheet, and the pager.
//! Narrow widths keep the identifying columns only.

use nsh_base::{button, theme};
use nsh_core::prelude::*;

use super::model::{self, Order, SortKey, Status};
use super::state::{PAGE_SIZE, Workspace, order};
use crate::ui::{self, button::ButtonSize, button::ButtonVariant, layout::BadgeTone};

/// Below this width the table drops its secondary columns.
const WIDE: f32 = 640.0;

/// A column: its sort key, title, width (`None` grows) and whether it
/// shows on narrow widths.
struct Column {
    key: SortKey,
    title: &'static str,
    width: Option<f32>,
    narrow: bool,
    numeric: bool,
}

const COLUMNS: [Column; 7] = [
    Column {
        key: SortKey::Order,
        title: "Order",
        width: Some(76.0),
        narrow: true,
        numeric: false,
    },
    Column {
        key: SortKey::Date,
        title: "Date",
        width: Some(72.0),
        narrow: false,
        numeric: false,
    },
    Column {
        key: SortKey::Customer,
        title: "Customer",
        width: None,
        narrow: true,
        numeric: false,
    },
    Column {
        key: SortKey::Region,
        title: "Region",
        width: Some(120.0),
        narrow: false,
        numeric: false,
    },
    Column {
        key: SortKey::Channel,
        title: "Channel",
        width: Some(80.0),
        narrow: false,
        numeric: false,
    },
    Column {
        key: SortKey::Amount,
        title: "Amount",
        width: Some(100.0),
        narrow: true,
        numeric: true,
    },
    Column {
        key: SortKey::Status,
        title: "Status",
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
        SortKey::Status => order.status.label().to_owned(),
    }
}

/// A status as a badge: the tone carries meaning, the word says it too.
pub fn status_badge(status: Status) -> impl IntoElement {
    let tone = match status {
        Status::Paid => BadgeTone::Success,
        Status::Pending => BadgeTone::Warning,
        Status::Refunded => BadgeTone::Danger,
    };
    ui::layout::badge(status.label(), tone)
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
                text(move || format!("{}{}", column.title, arrow()))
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
    button()
        .on_press(move || ws.open(id))
        .accessibility_label(format!("Order {id}"))
        .flex_row()
        .items_center()
        .min_h(px(40.0))
        .border_t_1()
        .border_color(move || theme().border)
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
                            text(value(order, column.key))
                                .text_sm()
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
                format!(
                    "Showing {start}–{end} of {}",
                    model::thousands(total as u64)
                )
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
                    "Previous",
                    ButtonVariant::Outline,
                    ButtonSize::Small,
                    first,
                    Some("Previous page"),
                    move || ws.page.update(|p| *p = p.saturating_sub(1)),
                ))
                .child(
                    text(move || format!("Page {} of {}", ws.page.get() + 1, ws.pages()))
                        .text_xs()
                        .tabular_nums()
                        .text_color(move || theme().muted_foreground),
                )
                .child(ui::button::button_with(
                    "Next",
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

/// The table card.
pub fn orders_table(ws: Workspace) -> impl IntoElement {
    let wide = signal(true);
    ui::layout::card()
        .gap_0()
        .on_layout(move |frame: &Bounds<Points>| wide.set(frame.size.width.0 >= WIDE))
        .child(
            view()
                .flex_row()
                .items_center()
                .justify_between()
                .pb_2()
                .child(ui::text::section_title("Orders"))
                .child(
                    text(move || {
                        ws.copied
                            .get()
                            .map(|n| format!("Copied {n} rows as CSV"))
                            .unwrap_or_default()
                    })
                    .text_xs()
                    .text_color(move || theme().muted_foreground),
                ),
        )
        .child(view().flex_row().child(dynamic(move || {
            shown(wide)()
                .into_iter()
                .map(|at| header_cell(ws, &COLUMNS[at]).into_element())
                .collect::<Vec<_>>()
        })))
        .child(each(
            move || ws.page_rows(),
            |id: &u32| *id,
            move |id: ReadSignal<u32>, _| row(ws, id.get_untracked(), wide),
        ))
        .child(pager(ws))
}

/// The table's shape while it loads.
pub fn table_skeleton() -> impl IntoElement {
    ui::layout::card()
        .child(view().w(px(96.0)).child(ui::layout::skeleton()))
        .children((0..PAGE_SIZE).map(|_| ui::layout::skeleton_of(28.0)))
}
