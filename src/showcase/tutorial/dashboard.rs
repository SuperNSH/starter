//! The page's own demo content the tour walks through: a small mock
//! dashboard. Each spotlit control sits in a [`target`] frame that the
//! tour measures and scrolls to.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::state::Tour;
use super::tour::TARGETS;
use crate::store::locale;
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    controls::switch_row_with,
    field::text_field,
    layout::{card, section},
    table::table_of,
    tabs::tab_bar,
    text,
};

const RANGES: [&str; 3] = ["7 days", "30 days", "90 days"];

/// Daily revenue in hundreds, the chart's bars for the 7-day range.
const DAYS: [f32; 7] = [42.0, 55.0, 38.0, 61.0, 72.0, 49.0, 66.0];

/// The dashboard, its targets wired to `tour`.
pub fn dashboard(tour: Tour) -> impl IntoElement {
    let query = signal(String::new());
    let range = signal(0_usize);
    let active = signal(true);
    let scale = move || [1.0_f32, 4.1, 12.6][range.get()];
    view()
        .gap_6()
        .child(target(
            tour,
            0,
            text_field(query, locale::text("tutorial.search")()),
        ))
        .child(target(
            tour,
            1,
            tab_bar(move || range.get(), &RANGES, move |at| range.set(at)),
        ))
        .child(target(
            tour,
            2,
            view()
                .flex_row()
                .flex_wrap()
                .gap_3()
                .child(metric(
                    "tutorial.metric.revenue",
                    move || format!("${:.1}k", 38.3 * scale()),
                    "+12%",
                ))
                .child(metric(
                    "tutorial.metric.users",
                    move || format!("{}", (1284.0 * scale().sqrt()) as u32),
                    "+4%",
                ))
                .child(metric(
                    "tutorial.metric.churn",
                    move || "2.1%".to_owned(),
                    "-0.3 pt",
                )),
        ))
        .child(target(tour, 3, chart(move || range.get())))
        .child(target(
            tour,
            4,
            view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .justify_between()
                .gap_3()
                .child(switch_row_with(
                    locale::text("tutorial.only_active"),
                    active,
                    move |next| active.set(next),
                    "Only active customers",
                ))
                .child(button_with(
                    locale::text("tutorial.export"),
                    ButtonVariant::Outline,
                    ButtonSize::Medium,
                    false,
                    Some("Export the dashboard"),
                    || crate::ui::toast::notify(locale::text("tutorial.exported")()),
                )),
        ))
        .child(section(
            locale::text("tutorial.orders"),
            // The search and the switch the tour points at narrow these rows.
            dynamic(move || {
                let rows = matching(&query.get(), active.get());
                table_of(&["Order", "Customer", "Total"], &rows).into_element()
            }),
        ))
        .child(target(
            tour,
            5,
            view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap_3()
                .child(button_with(
                    locale::text("tutorial.restart"),
                    ButtonVariant::Secondary,
                    ButtonSize::Medium,
                    false,
                    None,
                    move || tour.start(),
                ))
                .child(text::muted(locale::text("tutorial.restart_note"))),
        ))
}

/// A spotlit control: named for tests, measured whenever its frame moves.
fn target(tour: Tour, index: usize, child: impl IntoElement) -> impl IntoElement {
    view()
        .test_id(TARGETS[index])
        .element_ref(&tour.targets[index])
        .on_layout(move |_: &Bounds<Points>| tour.measure())
        .child(child)
}

/// A headline number; `label` is its string key.
fn metric(
    label: &'static str,
    value: impl Fn() -> String + 'static,
    change: &'static str,
) -> impl IntoElement {
    card()
        .flex_1()
        .min_w(px(150.0))
        .gap_1()
        .child(text::muted(locale::text(label)))
        .child(
            text(value)
                .text_xl()
                .font_weight(FontWeight::SEMIBOLD)
                .tabular_nums(),
        )
        .child(
            text(change)
                .text_xs()
                .text_color(move || theme().muted_foreground),
        )
}

/// Daily bars: their heights from the data, scaled by the range so a
/// change of range visibly changes them.
fn chart(range: impl Fn() -> usize + Copy + 'static) -> impl IntoElement {
    let height = 140.0;
    card()
        .gap_3()
        .child(text::section_title(locale::text("tutorial.chart")))
        .child(
            view()
                .flex_row()
                .items_end()
                .gap_2()
                .h(px(height))
                .label("Daily revenue bar chart")
                .children(DAYS.iter().enumerate().map(move |(day, value)| {
                    let value = *value;
                    view()
                        .flex_1()
                        .rounded_t(px(4.0))
                        .bg(move || theme().chart_1)
                        .h(move || {
                            let wobble = ((day + range() * 3) % 7) as f32 * 4.0;
                            px((value + wobble) / 90.0 * height)
                        })
                })),
        )
}

/// The recent orders: id, customer, total, and whether the customer is active.
const ORDERS: [(&str, &str, &str, bool); 6] = [
    ("#1042", "Ada Lovelace", "$420.00", true),
    ("#1041", "Grace Hopper", "$88.50", true),
    ("#1040", "Alan Turing", "$1,204.10", false),
    ("#1039", "Edsger Dijkstra", "$64.00", true),
    ("#1038", "Barbara Liskov", "$310.75", true),
    ("#1037", "Donald Knuth", "$999.99", false),
];

/// The orders whose id or customer holds `query` (any case), active
/// customers' only when `only_active`.
fn matching(query: &str, only_active: bool) -> Vec<Vec<SharedString>> {
    let query = query.trim().to_lowercase();
    ORDERS
        .iter()
        .filter(|(id, who, _, active)| {
            (*active || !only_active)
                && (id.contains(&query) || who.to_lowercase().contains(&query))
        })
        .map(|(id, who, total, _)| vec![(*id).into(), (*who).into(), (*total).into()])
        .collect()
}
