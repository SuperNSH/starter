//! The workspace's charts on `nsh/base/plot`: revenue over the range (an
//! area under a line), revenue per channel (bars) and per region (a donut).

use nsh_base::plot::{
    AxisPlacement, BandScale, BarCornerRadii, Curve, Scale, SliceClass, area, bar, grid, line, pie,
    plot, plot_axis,
};
use nsh_base::theme;
use nsh_core::{
    element::{RowAccessor, Rows},
    geometry::Radians,
    prelude::*,
};
// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use super::model::{self, CHANNELS, Order, REGIONS};
use super::state::{Workspace, orders};
use crate::store::locale;
use crate::ui;

/// The chart tokens, by series position.
fn tint(at: usize) -> AdaptiveColor {
    match at % 5 {
        0 => theme().chart_1,
        1 => theme().chart_2,
        2 => theme().chart_3,
        3 => theme().chart_4,
        _ => theme().chart_5,
    }
}

/// The same tints as classes, for the donut's slices.
const SLICE_CLASSES: [&str; 5] = [
    "fill-chart-1",
    "fill-chart-2",
    "fill-chart-3",
    "fill-chart-4",
    "fill-chart-5",
];

/// A chart's card: a title (a translation key), a figure under it and
/// the chart.
fn chart_card(
    title: &'static str,
    figure: impl Fn() -> String + 'static,
    basis: f32,
    chart: impl IntoElement,
) -> impl IntoElement {
    view()
        .flex_grow(1.0)
        .basis(px(basis))
        .min_w(px(240.0))
        .child(
            ui::layout::card()
                .child(
                    view()
                        .gap_1()
                        .child(ui::text::muted(locale::text(title)))
                        .child(
                            text(figure)
                                .text_lg()
                                .font_weight(FontWeight::SEMIBOLD)
                                .tabular_nums()
                                .text_color(move || theme().card_foreground),
                        ),
                )
                .child(chart),
        )
}

/// One legend entry: a swatch and a name with its share.
fn legend_entry(at: usize, label: impl Fn() -> String + 'static) -> impl IntoElement {
    view()
        .flex_row()
        .items_center()
        .gap_2()
        .child(
            view()
                .size(px(10.0))
                .flex_shrink_0()
                .rounded(px(3.0))
                .bg(move || tint(at)),
        )
        .child(
            // Shrinks and wraps in a narrow card rather than running past it.
            text(label)
                .flex_1()
                .min_w(px(0.0))
                .text_xs()
                .tabular_nums()
                .text_color(move || theme().muted_foreground),
        )
}

/// The largest value's nice ceiling: the y domain's top.
fn top_of(values: &[f64]) -> f64 {
    model::nice_ceiling(values.iter().copied().fold(0.0, f64::max))
}

/// A linear y scale from zero to `top`.
fn scale_to(top: f64) -> Scale {
    Scale::Linear {
        domain: Some([0.0, top]),
        reverse: false,
    }
}

/// Grid lines at each quarter of `top`.
fn quarters(top: f64) -> Vec<f64> {
    (1..=4).map(|q| top * f64::from(q) / 4.0).collect()
}

/// The range's first and last day, as the revenue chart's caption.
fn range_caption(ws: Workspace) -> String {
    let days = ws.range.get().days();
    let end = model::today();
    let start = end - chrono::Days::new(u64::from(days - 1));
    format!("{} – {}", start.format("%b %-d"), end.format("%b %-d"))
}

/// Revenue per day across the range.
fn revenue_chart(ws: Workspace) -> impl IntoElement {
    let series = computed(move || ws.filter.with(|f| model::daily_revenue(orders(), f)));
    let rows = computed(move || {
        let values = series.get();
        Rows::from_columns(values.len(), [("revenue".into(), values)])
    });
    let total = move || model::money(series.with(|s| s.iter().sum()));
    chart_card(
        "analytics.chart.revenue",
        total,
        420.0,
        view()
            .gap_2()
            .child(
                plot()
                    .data(rows)
                    .y(RowAccessor::key("revenue"))
                    .y_scale(move || Some(scale_to(series.with(|s| top_of(s)))))
                    .accessibility_label("Revenue per day")
                    .w_full()
                    .h(px(180.0))
                    .child(
                        grid()
                            .y(move || Some(quarters(series.with(|s| top_of(s)))))
                            .stroke_color(move || theme().border),
                    )
                    .child(
                        area()
                            .curve(Curve::Natural)
                            .fill_color(move || theme().chart_1.opacity(0.15)),
                    )
                    .child(
                        line()
                            .curve(Curve::Natural)
                            .stroke_color(move || theme().chart_1)
                            .stroke_width(px(2.0)),
                    ),
            )
            .child(
                text(move || range_caption(ws))
                    .text_xs()
                    .tabular_nums()
                    .text_color(move || theme().muted_foreground),
            ),
    )
}

fn channel_of(order: &Order) -> usize {
    order.channel
}

fn region_of(order: &Order) -> usize {
    order.region
}

/// A band scale over the channels' names.
fn channel_scale() -> Scale {
    let mut band = BandScale::default();
    band.domain = Some(CHANNELS.iter().map(|c| SharedString::from(*c)).collect());
    band.padding_inner = percentage(0.35);
    band.padding_outer = percentage(0.15);
    Scale::Band(band)
}

/// The caption naming the channel with the most paid revenue, if any,
/// in the app's language. Pure: the binding that shows it tracks the
/// language.
fn top_channel(split: &[f64]) -> String {
    let best = split
        .iter()
        .enumerate()
        .filter(|(_, v)| **v > 0.0)
        .max_by(|a, b| a.1.total_cmp(b.1));
    match best {
        Some((at, _)) => t!("analytics.chart.top", name = CHANNELS[at]).to_string(),
        None => t!("analytics.chart.no_paid").to_string(),
    }
}

/// Revenue per channel.
fn channel_chart(ws: Workspace) -> impl IntoElement {
    let split = computed(move || {
        ws.filter
            .with(|f| model::split(orders(), f, CHANNELS.len(), channel_of))
    });
    let rows =
        computed(move || Rows::from_columns(CHANNELS.len(), [("revenue".into(), split.get())]));
    let top = move || {
        locale::app_locale();
        split.with(|s| top_channel(s))
    };
    chart_card(
        "analytics.chart.by_channel",
        top,
        260.0,
        plot()
            .data(rows)
            .x_scale(Some(channel_scale()))
            .y_scale(move || Some(scale_to(split.with(|s| top_of(s)))))
            .accessibility_label("Revenue per channel")
            .w_full()
            .h(px(160.0))
            .mb(px(20.0))
            .child(
                grid()
                    .y(move || Some(quarters(split.with(|s| top_of(s)))))
                    .stroke_color(move || theme().border),
            )
            .child(
                plot_axis()
                    .placement(AxisPlacement::Bottom)
                    .label_class("pt-1 text-xs text-muted-foreground"),
            )
            .child(
                bar()
                    .value(RowAccessor::key("revenue"))
                    .fill_color(move || theme().chart_2)
                    .corner_radii(BarCornerRadii::all(px(3.0))),
            ),
    )
}

/// Revenue per region, as a donut with its legend.
fn region_chart(ws: Workspace) -> impl IntoElement {
    let split = computed(move || {
        ws.filter
            .with(|f| model::split(orders(), f, REGIONS.len(), region_of))
    });
    let rows =
        computed(move || Rows::from_columns(REGIONS.len(), [("revenue".into(), split.get())]));
    let share = move |at: usize| {
        split.with(|s| {
            let total: f64 = s.iter().sum();
            let part = if total > 0.0 {
                s[at] / total * 100.0
            } else {
                0.0
            };
            format!("{} {part:.0}%", REGIONS[at])
        })
    };
    chart_card(
        "analytics.chart.by_region",
        move || {
            let count = split.with(|s| s.iter().filter(|v| **v > 0.0).count());
            locale::app_locale();
            t!("analytics.chart.regions", count = count).to_string()
        },
        260.0,
        view()
            .flex_row()
            .items_center()
            .gap_4()
            .child(
                plot()
                    .data(rows)
                    .accessibility_label("Revenue per region")
                    .size(px(132.0))
                    .child(
                        pie()
                            .value(RowAccessor::key("revenue"))
                            .inner_radius(relative(0.62))
                            .pad_angle(Radians(0.02))
                            .corner_radius(px(2.0))
                            .slice_class(SliceClass::from_fn(|at| SLICE_CLASSES[at % 5].into())),
                    ),
            )
            .child(
                view().flex_1().min_w(px(0.0)).gap_2().children(
                    (0..REGIONS.len()).map(move |at| legend_entry(at, move || share(at))),
                ),
            ),
    )
}

/// The three charts, wrapping onto rows as the width allows.
pub fn chart_row(ws: Workspace) -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .gap_3()
        .child(revenue_chart(ws))
        .child(channel_chart(ws))
        .child(region_chart(ws))
}

/// The charts' shape while they load.
pub fn chart_skeletons() -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .gap_3()
        .children([420.0_f32, 260.0, 260.0].map(|basis| {
            view()
                .flex_grow(1.0)
                .basis(px(basis))
                .min_w(px(240.0))
                .child(
                    ui::layout::card()
                        .child(view().w(px(120.0)).child(ui::layout::skeleton()))
                        .child(ui::layout::skeleton_of(160.0)),
                )
        }))
}

#[cfg(test)]
mod tests {
    #[test]
    fn no_revenue_names_no_top_channel() {
        assert_eq!(super::top_channel(&[0.0, 0.0, 0.0]), "No paid revenue");
        assert_eq!(
            super::top_channel(&[1.0, 3.0, 2.0]),
            format!("Top: {}", super::CHANNELS[1])
        );
    }
}
