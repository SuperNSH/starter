//! Charts on `nsh/base/plot`: a candlestick of a week of prices, a radar
//! of review scores and bars stacked by device.

use nsh_base::plot::{
    AxisPlacement, BandScale, BarBase, Scale, bar, grid, plot, plot_axis, radial_grid, radial_line,
    rule,
};
use nsh_core::element::{RowAccessor, Rows};

use crate::store::locale::text as tr;

use super::basics::filled;
use super::*;

/// Open, high, low and close of each day.
const CANDLES: [(f64, f64, f64, f64); 10] = [
    (100.0, 106.0, 98.0, 104.0),
    (104.0, 108.0, 101.0, 102.0),
    (102.0, 103.0, 95.0, 97.0),
    (97.0, 101.0, 94.0, 100.0),
    (100.0, 111.0, 99.0, 109.0),
    (109.0, 112.0, 104.0, 105.0),
    (105.0, 107.0, 100.0, 106.0),
    (106.0, 115.0, 105.0, 113.0),
    (113.0, 114.0, 107.0, 108.0),
    (108.0, 112.0, 106.0, 111.0),
];

/// Each score's name (a string key) and value.
const SCORES: [(&str, f64); 6] = [
    ("gallery.charts.speed", 82.0),
    ("gallery.charts.design", 74.0),
    ("gallery.charts.docs", 61.0),
    ("gallery.charts.tests", 90.0),
    ("gallery.charts.access", 68.0),
    ("gallery.charts.size", 77.0),
];

/// The devices as the rows name them, and their names to read.
const DEVICES: [&str; 3] = ["Desktop", "Mobile", "Tablet"];
const DEVICE_NAMES: [&str; 3] = [
    "gallery.charts.desktop",
    "gallery.charts.mobile",
    "gallery.charts.tablet",
];
const MONTHS: [&str; 6] = ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];
const VISITS: [[f64; 6]; 3] = [
    [186.0, 305.0, 237.0, 173.0, 209.0, 214.0],
    [80.0, 200.0, 120.0, 190.0, 130.0, 140.0],
    [40.0, 60.0, 55.0, 70.0, 45.0, 80.0],
];

/// How many days closed above their open.
pub(super) fn rising_days(candles: &[(f64, f64, f64, f64)]) -> usize {
    candles
        .iter()
        .filter(|(open, _, _, close)| close >= open)
        .count()
}

fn band(labels: &[&'static str]) -> Scale {
    let mut band = BandScale::default();
    band.domain = Some(labels.iter().map(|l| SharedString::from(*l)).collect());
    band.padding_inner = percentage(0.3);
    band.padding_outer = percentage(0.1);
    Scale::Band(band)
}

fn linear(low: f64, high: f64) -> Scale {
    Scale::Linear {
        domain: Some([low, high]),
        reverse: false,
    }
}

fn chart_card(
    title: &'static str,
    caption: impl Fn() -> String + 'static,
    chart: impl IntoElement,
) -> impl IntoElement {
    view()
        .flex_grow(1.0)
        .basis(px(280.0))
        .min_w(px(240.0))
        .child(
            layout::card()
                .child(text::label(tr(title)))
                .child(chart)
                .child(text::muted(caption)),
        )
}

fn candlestick() -> impl IntoElement {
    // A candle rising is drawn in the up color, falling in the down color:
    // two bar marks, each with the other's rows empty (NaN).
    let pick = |rising: bool, f: fn(&(f64, f64, f64, f64)) -> f64| {
        CANDLES
            .iter()
            .map(|c| {
                if (c.3 >= c.0) == rising {
                    f(c)
                } else {
                    f64::NAN
                }
            })
            .collect::<Vec<_>>()
    };
    let rows = Rows::from_columns(
        CANDLES.len(),
        [
            ("high".into(), CANDLES.iter().map(|c| c.1).collect()),
            ("low".into(), CANDLES.iter().map(|c| c.2).collect()),
            ("up_open".into(), pick(true, |c| c.0)),
            ("up_close".into(), pick(true, |c| c.3)),
            ("down_open".into(), pick(false, |c| c.0)),
            ("down_close".into(), pick(false, |c| c.3)),
        ],
    );
    let days: Vec<&'static str> = vec!["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"];
    chart_card(
        "gallery.charts.candlestick",
        || {
            filled(
                "gallery.charts.rising",
                &[
                    ("rising", rising_days(&CANDLES).to_string()),
                    ("days", CANDLES.len().to_string()),
                ],
            )
        },
        plot()
            .data(rows)
            .x_scale(Some(band(&days)))
            .y_scale(Some(linear(90.0, 120.0)))
            .accessibility_label("Daily prices")
            .w_full()
            .h(px(180.0))
            .child(
                grid()
                    .y(Some(vec![95.0, 105.0, 115.0]))
                    .stroke_color(move || theme().border),
            )
            .child(
                rule()
                    .value(RowAccessor::key("high"))
                    .base(BarBase::Row(RowAccessor::key("low")))
                    .stroke_color(move || theme().muted_foreground),
            )
            .child(
                bar()
                    .value(RowAccessor::key("up_close"))
                    .base(BarBase::Row(RowAccessor::key("up_open")))
                    .fill_color(crate::ui::tokens::up),
            )
            .child(
                bar()
                    .value(RowAccessor::key("down_close"))
                    .base(BarBase::Row(RowAccessor::key("down_open")))
                    .fill_color(crate::ui::tokens::down),
            ),
    )
}

fn radar() -> impl IntoElement {
    let rows = Rows::from_columns(
        SCORES.len(),
        [("score".into(), SCORES.iter().map(|s| s.1).collect())],
    );
    let average = SCORES.iter().map(|s| s.1).sum::<f64>() / SCORES.len() as f64;
    chart_card(
        "gallery.charts.radar",
        move || {
            filled(
                "gallery.charts.scores",
                &[
                    ("average", format!("{average:.0}")),
                    ("best", tr("gallery.charts.tests")()),
                ],
            )
        },
        view()
            .items_center()
            .child(
                plot()
                    .data(rows)
                    .y_scale(Some(linear(0.0, 100.0)))
                    .accessibility_label("Review scores")
                    .size(px(180.0))
                    .child(
                        radial_grid()
                            .rings(vec![25.0, 50.0, 75.0, 100.0])
                            .spokes(true)
                            .stroke_color(move || theme().border),
                    )
                    .child(
                        radial_line()
                            .radius(RowAccessor::key("score"))
                            .closed(true)
                            .dot(true)
                            .fill_color(move || theme().chart_1.opacity(0.25))
                            .stroke_color(move || theme().chart_1)
                            .stroke_width(px(2.0)),
                    ),
            )
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .justify_center()
                    .gap_2()
                    .children(SCORES.map(|(name, score)| {
                        text::muted(move || format!("{} {score}", tr(name)()))
                    })),
            ),
    )
}

fn stacked_bars() -> impl IntoElement {
    let rows = Rows::from_columns(
        MONTHS.len(),
        DEVICES
            .iter()
            .zip(VISITS)
            .map(|(device, values)| (SharedString::from(device.to_lowercase()), values.to_vec())),
    );
    let tint = |at: usize| {
        move || match at {
            0 => theme().chart_1,
            1 => theme().chart_2,
            _ => theme().chart_3,
        }
    };
    let totals: Vec<f64> = (0..MONTHS.len())
        .map(|m| VISITS.iter().map(|d| d[m]).sum())
        .collect();
    let best = totals
        .iter()
        .enumerate()
        .max_by(|a, b| a.1.total_cmp(b.1))
        .map_or(0, |(at, _)| at);
    let most = totals[best];
    chart_card(
        "gallery.charts.stacked_bars",
        move || {
            filled(
                "gallery.charts.leads",
                &[
                    ("month", MONTHS[best].to_owned()),
                    ("visits", most.to_string()),
                ],
            )
        },
        view()
            .gap_2()
            .child(
                plot()
                    .data(rows)
                    .x_scale(Some(band(&MONTHS)))
                    .y_scale(Some(linear(0.0, 600.0)))
                    .accessibility_label("Visits by device")
                    .w_full()
                    .h(px(180.0))
                    .mb(px(20.0))
                    .child(
                        grid()
                            .y(Some(vec![150.0, 300.0, 450.0, 600.0]))
                            .stroke_color(move || theme().border),
                    )
                    .child(
                        plot_axis()
                            .placement(AxisPlacement::Bottom)
                            .label_class("pt-1 text-xs text-muted-foreground"),
                    )
                    .children(DEVICES.iter().enumerate().map(move |(at, device)| {
                        bar()
                            .value(RowAccessor::key(device.to_lowercase()))
                            .stack(SharedString::from("visits"))
                            .fill_color(tint(at))
                    })),
            )
            .child(
                view()
                    .flex_row()
                    .gap_3()
                    .children(DEVICE_NAMES.iter().enumerate().map(move |(at, device)| {
                        view()
                            .flex_row()
                            .items_center()
                            .gap_1()
                            .child(view().size(px(10.0)).rounded_sm().bg(tint(at)))
                            .child(text::muted(tr(device)))
                    })),
            ),
    )
}

pub(super) fn charts_section() -> impl IntoElement {
    layout::section(
        tr("gallery.charts.title"),
        view()
            .flex_row()
            .flex_wrap()
            .gap_3()
            .child(candlestick())
            .child(radar())
            .child(stacked_bars()),
    )
}

#[cfg(test)]
mod tests {
    use super::{CANDLES, rising_days};

    #[test]
    fn a_day_rises_when_it_closes_at_or_above_its_open() {
        assert_eq!(rising_days(&CANDLES), 6);
        assert_eq!(rising_days(&[(1.0, 2.0, 0.5, 1.0)]), 1);
    }
}
