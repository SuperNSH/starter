//! The menu bar charts preview: a strip shaped like the desktop's menu bar
//! whose status item shows the CPU, and its popover with the CPU and memory
//! charts. NSH 0.7.1's tray icon takes a menu, not a view, so the charts
//! preview here in the app's own popover.

use nsh_base::plot::{Curve, Scale, area, line, plot};
use nsh_base::theme;
use nsh_core::{
    element::{RowAccessor, Rows},
    prelude::*,
};

use super::controls::{capability_badge, words};
use super::metrics::Metrics;
use super::view::System;
use crate::store::locale;
use crate::ui::button::{ButtonSize, ButtonVariant, button_with};
use crate::ui::popups::popover_of;

/// A chart of one series for the popover, `0..100`.
fn mini_chart(
    sys: System,
    pick: fn(&Metrics) -> Vec<f64>,
    tint: fn() -> AdaptiveColor,
    label: &'static str,
) -> impl IntoElement {
    let rows = computed(move || {
        sys.metrics.with(|m| {
            let v = pick(m);
            Rows::from_columns(v.len(), [("v".into(), v)])
        })
    });
    plot()
        .data(rows)
        .y(RowAccessor::key("v"))
        .y_scale(Some(Scale::Linear {
            domain: Some([0.0, 100.0]),
            reverse: false,
        }))
        .accessibility_label(label)
        .w_full()
        .h(px(56.0))
        .child(
            area()
                .curve(Curve::Natural)
                .fill_color(move || tint().opacity(0.18)),
        )
        .child(
            line()
                .curve(Curve::Natural)
                .stroke_color(tint)
                .stroke_width(px(1.5)),
        )
}

/// A labelled chart row of the popover.
fn chart_row(
    title: &'static str,
    value: impl Fn() -> String + 'static,
    id: &'static str,
    chart: impl IntoElement,
) -> impl IntoElement {
    view()
        .flex_col()
        .gap_1()
        .child(
            view()
                .flex_row()
                .justify_between()
                .child(
                    text(move || words(title))
                        .text_xs()
                        .text_color(move || theme().muted_foreground),
                )
                .child(
                    text(value)
                        .text_xs()
                        .tabular_nums()
                        .test_id(id)
                        .text_color(move || theme().foreground),
                ),
        )
        .child(chart)
}

/// The popover's content.
fn panel(sys: System) -> impl IntoElement {
    view()
        .w(px(260.0))
        .flex_col()
        .gap_3()
        .child(
            view()
                .flex_row()
                .items_center()
                .justify_between()
                .child(
                    text(locale::text("system.menubar.title"))
                        .text_sm()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(move || theme().foreground),
                )
                .child(
                    view()
                        .test_id("system-menubar-source")
                        .child(capability_badge(
                            sys.metrics.with_untracked(|m| m.capability()),
                        )),
                ),
        )
        .child(chart_row(
            "CPU",
            move || format!("{:.0}%", sys.metrics.with(|m| m.cpu_now())),
            "system-menubar-cpu",
            mini_chart(sys, |m| m.cpu.clone(), || theme().chart_1, "CPU load"),
        ))
        .child(chart_row(
            "system.widget.memory",
            move || format!("{:.0}%", sys.metrics.with(|m| m.memory_now())),
            "system-menubar-memory",
            mini_chart(
                sys,
                |m| m.memory.clone(),
                || theme().chart_2,
                "Memory in use",
            ),
        ))
        .child(
            text(move || words(sys.metrics.with_untracked(|m| m.note())))
                .text_xs()
                .text_color(move || theme().muted_foreground),
        )
}

/// The strip: a few quiet menu titles, then the status item.
pub(crate) fn menubar_preview(sys: System) -> impl IntoElement {
    let trigger = button_with(
        move || format!("CPU {:.0}%", sys.metrics.with(|m| m.cpu_now())),
        ButtonVariant::Ghost,
        ButtonSize::Small,
        false,
        Some("Menu bar CPU"),
        || {},
    );
    view()
        .w_full()
        .flex_row()
        .items_center()
        .gap_3()
        .px_3()
        .min_h(px(32.0))
        .rounded(move || theme().radius)
        .bg(move || theme().muted)
        .children(
            [
                "system.menubar.file",
                "system.menubar.edit",
                "system.menubar.view",
            ]
            .map(|title| {
                text(locale::text(title))
                    .text_xs()
                    .text_color(move || theme().muted_foreground)
            }),
        )
        .child(view().flex_1())
        .child(popover_of(trigger, panel(sys), |_| {}))
}
