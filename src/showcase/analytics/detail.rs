//! The detail sheet of one order: its fields as a description list and a
//! chart of its customer's recent orders, the order itself highlighted.

use nsh_base::plot::{BandScale, BarCornerRadii, Scale, bar, plot};
use nsh_base::theme;
use nsh_core::{
    element::{RowAccessor, Rows},
    prelude::*,
};
// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use super::model::{self, Order};
use super::state::{Workspace, order, orders};
use super::table::status_badge;
use crate::store::locale;
use crate::ui::{self, button::ButtonSize, button::ButtonVariant};

/// How many of the customer's orders the chart shows.
const HISTORY: usize = 12;

/// One label (a translation key) and value line of the description list.
fn field(label: &'static str, value: String) -> impl IntoElement {
    view()
        .flex_row()
        .justify_between()
        .gap_3()
        .py_2()
        .border_b_1()
        .border_color(move || theme().border)
        .child(ui::text::muted(locale::text(label)))
        .child(ui::text::body(value))
}

/// The customer's last orders up to and including `order`, oldest first.
fn history(order: &Order) -> Vec<&'static Order> {
    let mut past: Vec<&'static Order> = orders()
        .iter()
        .filter(|o| o.customer == order.customer && o.day >= order.day)
        .take(HISTORY)
        .collect();
    past.reverse();
    past
}

/// A band scale of `count` slots, one per order.
fn slots(count: usize) -> Scale {
    let mut band = BandScale::default();
    band.domain = Some(
        (0..count)
            .map(|at| SharedString::from(at.to_string()))
            .collect(),
    );
    band.padding_inner = percentage(0.3);
    band.padding_outer = percentage(0.1);
    Scale::Band(band)
}

/// The bars of the customer's history; the order itself in the primary tint.
fn history_chart(order: &'static Order) -> impl IntoElement {
    let past = history(order);
    let amount = |o: &Order| o.cents as f64 / 100.0;
    // Two stacked series share each slot: the order itself, and the rest.
    let others: Vec<f64> = past
        .iter()
        .map(|o| if o.id == order.id { 0.0 } else { amount(o) })
        .collect();
    let this: Vec<f64> = past
        .iter()
        .map(|o| if o.id == order.id { amount(o) } else { 0.0 })
        .collect();
    let top = model::nice_ceiling(past.iter().map(|o| amount(o)).fold(0.0, f64::max));
    let count = past.len();
    view()
        .gap_2()
        .child(ui::text::label(move || {
            locale::app_locale();
            t!(
                "analytics.detail.history",
                customer = order.customer,
                count = count
            )
            .to_string()
        }))
        .child(
            plot()
                .data(Rows::from_columns(
                    count,
                    [("others".into(), others), ("this".into(), this)],
                ))
                .x_scale(Some(slots(count)))
                .y_scale(Some(Scale::Linear {
                    domain: Some([0.0, top]),
                    reverse: false,
                }))
                .accessibility_label("Customer order history")
                .w_full()
                .h(px(120.0))
                .child(
                    bar()
                        .value(RowAccessor::key("others"))
                        .stack("history")
                        .fill_color(move || theme().muted_foreground.opacity(0.35))
                        .corner_radii(BarCornerRadii::all(px(2.0))),
                )
                .child(
                    bar()
                        .value(RowAccessor::key("this"))
                        .stack("history")
                        .fill_color(move || theme().primary)
                        .corner_radii(BarCornerRadii::all(px(2.0))),
                ),
        )
}

/// The sheet's content, made again for each selected order.
pub fn detail(ws: Workspace) -> impl IntoElement {
    dynamic(move || {
        let selected = ws.selected.get();
        untracked(|| order_detail(ws, selected))
    })
}

/// One order's fields, history and the close button.
fn order_detail(ws: Workspace, selected: Option<u32>) -> AnyElement {
    let Some(order) = selected.and_then(order) else {
        return ui::text::muted(locale::text("analytics.detail.none")).into_element();
    };
    view()
        .gap_4()
        .child(
            view()
                .flex_row()
                .items_center()
                .justify_between()
                .child(ui::text::title(move || {
                    locale::app_locale();
                    t!("analytics.detail.title", id = order.id).to_string()
                }))
                .child(status_badge(order.status)),
        )
        .child(
            view()
                .child(field(
                    "analytics.column.customer",
                    order.customer.to_owned(),
                ))
                .child(field(
                    "analytics.column.date",
                    order.date().format("%b %-d, %Y").to_string(),
                ))
                .child(field(
                    "analytics.column.region",
                    order.region_name().to_owned(),
                ))
                .child(field(
                    "analytics.column.channel",
                    order.channel_name().to_owned(),
                ))
                .child(field("analytics.column.amount", model::cents(order.cents))),
        )
        .child(history_chart(order))
        .child(ui::button::button_with(
            locale::text("analytics.detail.close"),
            ButtonVariant::Outline,
            ButtonSize::Medium,
            false,
            Some("Close details"),
            move || ws.sheet_open.set(false),
        ))
        .into_element()
}
