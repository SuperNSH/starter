//! The widgets' contents: the battery ring, the live metric charts, the
//! weather card and the calendar card. Each reads the page's signals and
//! the size it was given; the frame around them is the board's.

use std::f32::consts::TAU;

use chrono::{Datelike, NaiveDate};
use nsh_base::plot::{Curve, Scale, area, grid, line, plot};
use nsh_base::theme;
use nsh_core::{
    Bounds, Points,
    canvas::{CanvasTextAlign, CanvasTextBaseline, LineCap},
    element::{RowAccessor, Rows},
    prelude::*,
};

use super::catalog::WidgetSize;
use super::controls::capability_badge;
use super::metrics::{Metrics, rate};
use super::source::battery_line;
use super::view::System;
use crate::store::locale;
use rust_i18n::t;

/// A chart's height at each size: a sparkline small, an area chart above.
fn chart_height(size: WidgetSize) -> f32 {
    match size {
        WidgetSize::S => 44.0,
        WidgetSize::M => 72.0,
        WidgetSize::L => 150.0,
    }
}

/// A big value over its caption.
fn figure(value: impl Fn() -> String + 'static, id: &'static str) -> impl IntoElement {
    text(value)
        .text_2xl()
        .font_weight(FontWeight::SEMIBOLD)
        .tabular_nums()
        .test_id(id)
        .text_color(move || theme().foreground)
}

fn caption(label: impl IntoReactive<SharedString>) -> impl IntoElement {
    text(label)
        .text_xs()
        .text_color(move || theme().muted_foreground)
}

/// The ring at `level` (0..1): a muted track, the charge over it, the
/// percentage in the middle; low charge turns the arc to the warning.
fn ring(side: f32, level: f32) -> Painter {
    let t = theme();
    let arc_color = if level < 0.2 {
        crate::ui::tokens::warning()
    } else {
        crate::ui::tokens::success()
    };
    let c = side / 2.0;
    let r = (side / 2.0 - 8.0).max(0.0);
    let start = -TAU / 4.0;
    Painter::new()
        .stroke_color(color(t.muted))
        .line_width(8.0)
        .begin_path()
        .arc(c, c, r, 0.0, TAU)
        .stroke()
        .stroke_color(color(arc_color))
        .line_cap(LineCap::Round)
        .begin_path()
        .arc(c, c, r, start, start + TAU * level.clamp(0.0, 1.0))
        .stroke()
        .font("600 18px system-ui")
        .fill_color(color(t.foreground))
        .text_align(CanvasTextAlign::Center)
        .text_baseline(CanvasTextBaseline::Middle)
        .fill_text(&format!("{:.0}%", level * 100.0), c, c)
}

/// The battery ring and its state.
pub(crate) fn battery_widget(
    sys: System,
    size: impl Fn() -> WidgetSize + Copy + 'static,
) -> impl IntoElement {
    let side = signal(0.0_f32);
    view()
        .flex_1()
        .flex_row()
        .items_center()
        .justify_center()
        .gap_4()
        .child(
            canvas(move || ring(side.get(), sys.state.with(|s| s.battery / 100.0)))
                .size(move || {
                    if size() == WidgetSize::L {
                        px(140.0)
                    } else {
                        px(96.0)
                    }
                })
                .label(move || format!("Battery {}", sys.state.with(battery_line)))
                .on_layout(move |frame: &Bounds<Points>| side.set(frame.size.width.0)),
        )
        .child(
            view()
                .flex_col()
                .gap_1()
                .child(
                    text(move || {
                        locale::app_locale();
                        sys.state.with(battery_line)
                    })
                    .text_sm()
                    .font_weight(FontWeight::MEDIUM)
                    .tabular_nums()
                    .test_id("system-widget-battery")
                    .text_color(move || theme().foreground),
                )
                .child(when(
                    move || size() != WidgetSize::S,
                    move || {
                        caption(move || {
                            locale::app_locale();
                            if sys.state.with(|s| s.charging) {
                                locale::text("system.battery.on_power")()
                            } else {
                                // Minutes left at the simulated drain.
                                let minutes = sys.state.with(|s| s.battery / 0.2 / 60.0);
                                let minutes = format!("{minutes:.0}");
                                t!("system.battery.left", minutes = minutes).to_string()
                            }
                        })
                    },
                )),
        )
}

/// Which metric a chart shows.
#[derive(Clone, Copy, PartialEq)]
pub(crate) enum Meter {
    Cpu,
    Memory,
    Network,
}

/// A live chart of `meter`: its value now, and its history as an area
/// (a sparkline at S) that moves one sample a second.
pub(crate) fn metric_widget(
    sys: System,
    meter: Meter,
    size: impl Fn() -> WidgetSize + Copy + 'static,
) -> impl IntoElement {
    let rows = computed(move || {
        sys.metrics.with(|m: &Metrics| {
            let n = m.cpu.len();
            match meter {
                Meter::Cpu => Rows::from_columns(n, [("v".into(), m.cpu.clone())]),
                Meter::Memory => Rows::from_columns(n, [("v".into(), m.memory.clone())]),
                Meter::Network => Rows::from_columns(
                    n,
                    [("v".into(), m.down.clone()), ("up".into(), m.up.clone())],
                ),
            }
        })
    });
    let top = move || match meter {
        Meter::Network => sys
            .metrics
            .with(|m| m.down.iter().copied().fold(500.0, f64::max)),
        _ => 100.0,
    };
    let (tint, id, source_id, label): (fn() -> AdaptiveColor, _, _, _) = match meter {
        Meter::Cpu => (
            || theme().chart_1,
            "system-widget-cpu",
            "system-widget-cpu-source",
            "CPU load, last 40 seconds",
        ),
        Meter::Memory => (
            || theme().chart_2,
            "system-widget-memory",
            "system-widget-memory-source",
            "Memory in use, last 40 seconds",
        ),
        Meter::Network => (
            || theme().chart_3,
            "system-widget-network",
            "system-widget-network-source",
            "Network traffic, last 40 seconds",
        ),
    };
    let value = move || {
        sys.metrics.with(|m| match meter {
            Meter::Cpu => format!("{:.0}%", m.cpu_now()),
            Meter::Memory => format!("{:.0}%", m.memory_now()),
            Meter::Network => format!("↓ {}  ↑ {}", rate(m.down_now()), rate(m.up_now())),
        })
    };
    let chart = plot()
        .data(rows)
        .y(RowAccessor::key("v"))
        .y_scale(move || {
            Some(Scale::Linear {
                domain: Some([0.0, top()]),
                reverse: false,
            })
        })
        .accessibility_label(label)
        .w_full()
        .h(move || px(chart_height(size())))
        .child(when(
            move || size() == WidgetSize::L,
            move || {
                grid()
                    .y(vec![0.0, 50.0, 100.0])
                    .stroke_color(move || theme().border)
            },
        ))
        .child(
            area()
                .curve(Curve::Natural)
                .fill_color(move || tint().opacity(0.18)),
        )
        .child(
            line()
                .curve(Curve::Natural)
                .stroke_color(tint)
                .stroke_width(px(2.0)),
        )
        .child(when(meter == Meter::Network, move || {
            line()
                .y(RowAccessor::key("up"))
                .curve(Curve::Natural)
                .stroke_color(move || theme().chart_4)
                .stroke_width(px(1.5))
        }));
    view()
        .flex_1()
        .flex_col()
        .justify_between()
        .gap_2()
        .child(
            view()
                .flex_row()
                .items_start()
                .justify_between()
                .gap_2()
                .child(if meter == Meter::Network {
                    text(value)
                        .text_sm()
                        .font_weight(FontWeight::MEDIUM)
                        .tabular_nums()
                        .test_id(id)
                        .text_color(move || theme().foreground)
                        .into_element()
                } else {
                    figure(value, id).into_element()
                })
                .child(view().test_id(source_id).child(capability_badge(
                    sys.metrics.with_untracked(|m| m.capability()),
                ))),
        )
        .child(chart)
}

/// The simulated weather at `unix_ms`: a day's swing of temperature and
/// the sky by the hour.
fn weather_at(unix_ms: f64) -> (f32, &'static str) {
    let hour = (unix_ms / 3_600_000.0).rem_euclid(24.0) as f32;
    let temp = 15.0 + 6.0 * ((hour - 9.0) / 24.0 * TAU).sin();
    let sky = match hour as u32 {
        6..=10 => "system.weather.clear",
        11..=16 => "system.weather.partly_cloudy",
        17..=20 => "system.weather.light_rain",
        _ => "system.weather.clear_night",
    };
    (temp.round(), sky)
}

/// The weather card: now, and the next hours at M and L.
pub(crate) fn weather_widget(
    sys: System,
    size: impl Fn() -> WidgetSize + Copy + 'static,
) -> impl IntoElement {
    let hours = move || if size() == WidgetSize::L { 6 } else { 4 };
    view()
        .flex_1()
        .flex_col()
        .gap_2()
        .child(figure(
            move || {
                let (temp, _) = weather_at(sys.now_ms.get());
                format!("{temp:.0}°")
            },
            "system-widget-weather",
        ))
        .child(caption(move || {
            let (_, sky) = weather_at(sys.now_ms.get());
            locale::app_locale();
            t!("system.weather.forecast", sky = t!(sky)).to_string()
        }))
        .child(when(
            move || size() != WidgetSize::S,
            move || {
                view()
                    .flex_row()
                    .gap_3()
                    .children((1..=6).map(move |ahead| {
                        when(
                            move || ahead <= hours(),
                            move || {
                                let at = move || sys.now_ms.get() + f64::from(ahead) * 3_600_000.0;
                                view()
                                    .flex_col()
                                    .items_center()
                                    .child(caption(move || {
                                        let h = (at() / 3_600_000.0).rem_euclid(24.0) as u32;
                                        let h = format!("{h:02}");
                                        locale::app_locale();
                                        t!("system.weather.hour", h = h).to_string()
                                    }))
                                    .child(
                                        text(move || format!("{:.0}°", weather_at(at()).0))
                                            .text_sm()
                                            .tabular_nums()
                                            .text_color(move || theme().foreground),
                                    )
                            },
                        )
                    }))
            },
        ))
}

/// The `n`th (from 0) of the comma-separated names under `key`, in the
/// language now.
fn nth_of(key: &'static str, n: usize) -> String {
    let names = locale::text(key)();
    names.split(',').nth(n).unwrap_or("?").trim().to_owned()
}

/// The date at `unix_ms` (UTC).
fn date_at(unix_ms: f64) -> NaiveDate {
    chrono::DateTime::from_timestamp_millis(unix_ms as i64)
        .map(|t| t.date_naive())
        .unwrap_or_default()
}

/// The month around `date` as weeks of seven cells from Monday; `None`
/// pads the first and last week.
pub(crate) fn month_grid(date: NaiveDate) -> Vec<[Option<u32>; 7]> {
    let first = date.with_day(1).unwrap_or(date);
    let next = if first.month() == 12 {
        NaiveDate::from_ymd_opt(first.year() + 1, 1, 1)
    } else {
        NaiveDate::from_ymd_opt(first.year(), first.month() + 1, 1)
    };
    let days = next.map_or(31, |n| (n - first).num_days() as u32);
    let lead = first.weekday().num_days_from_monday() as usize;
    let mut cells: Vec<Option<u32>> = vec![None; lead];
    cells.extend((1..=days).map(Some));
    cells.resize(cells.len().div_ceil(7) * 7, None);
    cells
        .chunks(7)
        .map(|week| std::array::from_fn(|i| week[i]))
        .collect()
}

/// One day cell; today is filled with the primary color.
fn day_cell(sys: System, week: usize, column: usize) -> impl IntoElement {
    let day = move || {
        month_grid(date_at(sys.now_ms.get()))
            .get(week)
            .and_then(|w| w[column])
    };
    let today = move || day() == Some(date_at(sys.now_ms.get()).day());
    view()
        .size(px(28.0))
        .items_center()
        .justify_center()
        .rounded_full()
        .style_when(today, |s| s.bg(move || theme().primary))
        .child(
            text(move || day().map(|d| d.to_string()).unwrap_or_default())
                .text_xs()
                .tabular_nums()
                .text_color(move || {
                    if today() {
                        theme().primary_foreground
                    } else {
                        theme().foreground
                    }
                }),
        )
}

/// The calendar card: today at S, the month around it at M and L.
pub(crate) fn calendar_widget(
    sys: System,
    size: impl Fn() -> WidgetSize + Copy + 'static,
) -> impl IntoElement {
    let date = move || date_at(sys.now_ms.get());
    view()
        .flex_1()
        .flex_col()
        .gap_2()
        .child(
            text(move || {
                let d = date();
                let month = nth_of("system.calendar.months", d.month0() as usize);
                t!(
                    "system.calendar.date",
                    month = month,
                    day = d.day(),
                    year = d.year()
                )
                .to_string()
            })
            .text_sm()
            .font_weight(FontWeight::MEDIUM)
            .test_id("system-widget-calendar")
            .text_color(move || theme().foreground),
        )
        .child(
            when(
                move || size() == WidgetSize::S,
                move || figure(move || date().day().to_string(), "system-calendar-day"),
            )
            .otherwise(move || {
                view()
                    .flex_col()
                    .gap_0p5()
                    .child(view().flex_row().children((0..7_usize).map(|d| {
                        let day = move || nth_of("system.calendar.weekdays", d);
                        view().w(px(28.0)).items_center().child(caption(day))
                    })))
                    // Six rows cover any month; a month of five leaves the
                    // last one empty.
                    .children((0..6).map(move |week| {
                        view()
                            .flex_row()
                            .children((0..7).map(move |column| day_cell(sys, week, column)))
                    }))
            }),
        )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_month_grid_starts_on_monday() {
        // January 1970 began on a Thursday and has 31 days.
        let grid = month_grid(NaiveDate::from_ymd_opt(1970, 1, 15).unwrap());
        assert_eq!(
            grid[0],
            [None, None, None, Some(1), Some(2), Some(3), Some(4)]
        );
        assert_eq!(grid.len(), 5);
        assert_eq!(grid[4][5], Some(31));
        // February 2021 fills four whole weeks.
        assert_eq!(
            month_grid(NaiveDate::from_ymd_opt(2021, 2, 1).unwrap()).len(),
            4
        );
    }

    #[test]
    fn the_weather_swings_over_the_day() {
        let (night, _) = weather_at(3.0 * 3_600_000.0);
        let (afternoon, sky) = weather_at(15.0 * 3_600_000.0);
        assert!(afternoon > night);
        assert_eq!(sky, "system.weather.partly_cloudy");
    }
}
