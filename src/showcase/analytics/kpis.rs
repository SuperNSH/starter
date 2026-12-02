//! The KPI cards: a figure, its change from the range before (rising in
//! the `up` token, falling in `down`) and a sparkline across the range.

use nsh_base::plot::{Curve, area, line, plot};
use nsh_base::theme;
use nsh_core::{
    element::{RowAccessor, Rows},
    prelude::*,
};

use super::model::{self, Kpi};
use super::state::Workspace;
use crate::store::locale;
use crate::ui;

/// Cards wrap: four in a row on a desktop, one per row on a phone.
fn grid_cell() -> View {
    view().flex_grow(1.0).basis(px(200.0)).min_w(px(160.0))
}

/// The arrow and the signed change, colored by its direction.
fn delta_row(kpi: Memo<Option<Kpi>>) -> impl IntoElement {
    let delta = move || kpi.with(|k| k.as_ref().and_then(|k| k.delta));
    let points = move || kpi.with(|k| k.as_ref().is_some_and(|k| k.points));
    let lower_is_better = move || kpi.with(|k| k.as_ref().is_some_and(|k| k.lower_is_better));
    let label = move |d: f64| {
        if points() {
            model::points_label(d)
        } else {
            model::delta_label(d)
        }
    };
    // The arrow follows the label, so a change that rounds to zero is no decline.
    let rising = move || delta().is_some_and(|d| !label(d).starts_with('−'));
    view()
        .flex_row()
        .items_center()
        .gap_1()
        .child(
            text(move || match delta() {
                Some(d) => format!("{} {}", if rising() { "▲" } else { "▼" }, label(d)),
                None => locale::text("analytics.kpi.no_prior")(),
            })
            .text_xs()
            .font_weight(FontWeight::MEDIUM)
            .tabular_nums()
            .text_color(move || match delta() {
                None => theme().muted_foreground,
                Some(_) if rising() != lower_is_better() => ui::tokens::up(),
                Some(_) => ui::tokens::down(),
            }),
        )
        .child(
            text(locale::text("analytics.kpi.vs_prior"))
                .text_xs()
                .text_color(move || theme().muted_foreground),
        )
}

/// One KPI card, reading the `at`th figure of the workspace.
fn kpi_card(ws: Workspace, at: usize) -> impl IntoElement {
    let kpi = computed(move || ws.kpis.with(|k| k.get(at).cloned()));
    let rows = computed(move || {
        let values = kpi.with(|k| k.as_ref().map(|k| k.spark.clone()).unwrap_or_default());
        Rows::from_columns(values.len(), [("v".into(), values)])
    });
    let key = kpi.with_untracked(|k| k.as_ref().map(|k| k.key).unwrap_or("kpi"));
    grid_cell().child(
        ui::layout::card()
            .gap_2()
            .test_id(match key {
                "revenue" => "analytics-kpi-revenue",
                "orders" => "analytics-kpi-orders",
                "aov" => "analytics-kpi-aov",
                _ => "analytics-kpi-refunds",
            })
            .child(ui::text::muted(locale::text(match key {
                "revenue" => "analytics.kpi.revenue",
                "orders" => "analytics.kpi.orders",
                "aov" => "analytics.kpi.aov",
                _ => "analytics.kpi.refunds",
            })))
            .child(
                text(move || kpi.with(|k| k.as_ref().map(|k| k.value.clone()).unwrap_or_default()))
                    .text_2xl()
                    .font_weight(FontWeight::SEMIBOLD)
                    .tabular_nums()
                    .text_color(move || theme().card_foreground),
            )
            .child(delta_row(kpi))
            .child(
                plot()
                    .data(rows)
                    .y(RowAccessor::key("v"))
                    .accessibility_label("Trend")
                    .w_full()
                    .h(px(36.0))
                    .child(
                        area()
                            .curve(Curve::Linear)
                            .fill_color(move || theme().chart_1.opacity(0.12)),
                    )
                    .child(
                        line()
                            .curve(Curve::Linear)
                            .stroke_color(move || theme().chart_1)
                            .stroke_width(px(1.5)),
                    ),
            ),
    )
}

/// The four KPI cards.
pub fn kpi_grid(ws: Workspace) -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .gap_3()
        .children((0..4).map(move |at| kpi_card(ws, at)))
}

/// The cards' shape while the figures load.
pub fn kpi_skeletons() -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .gap_3()
        .children((0..4).map(|_| {
            grid_cell().child(
                ui::layout::card()
                    .gap_2()
                    .child(view().w(px(80.0)).child(ui::layout::skeleton()))
                    .child(view().w(px(140.0)).child(ui::layout::skeleton_of(28.0)))
                    .child(ui::layout::skeleton_of(36.0)),
            )
        }))
}
