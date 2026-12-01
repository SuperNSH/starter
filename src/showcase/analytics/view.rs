//! The analytics page's layout: the filter bar, the state previews, then
//! the KPIs, charts and table (or their loading, empty or error state),
//! and the detail sheet over it all.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::model::{CHANNELS, REGIONS, Range};
use super::state::{Preview, Workspace};
use super::{charts, detail, kpis, table};
use crate::ui::{self, button::ButtonSize, button::ButtonVariant};

const RANGE_LABELS: &[&str] = &["7d", "30d", "90d"];

/// The select values: `all`, then each index.
const INDEX_VALUES: [&str; 4] = ["0", "1", "2", "3"];

/// A select's items: every one, then each name.
fn items(all: &'static str, names: [&'static str; 4]) -> Vec<nsh_base::SelectItem> {
    std::iter::once(ui::select::choice("all", all))
        .chain(
            INDEX_VALUES
                .iter()
                .zip(names)
                .map(|(value, name)| ui::select::choice(value, name)),
        )
        .collect()
}

/// The filter bar: range, region, channel, search and the export.
fn filters(ws: Workspace) -> impl IntoElement {
    let control = || view().flex_grow(1.0).basis(px(160.0));
    view()
        .flex_row()
        .flex_wrap()
        .items_end()
        .gap_3()
        .child(ui::tabs::tab_bar(
            move || {
                Range::ALL
                    .iter()
                    .position(|r| *r == ws.range.get())
                    .unwrap_or(1)
            },
            RANGE_LABELS,
            move |at| ws.range.set(Range::ALL[at]),
        ))
        .child(control().child(ui::select::select_field(
            "Region",
            items("All regions", REGIONS),
            ws.region,
            "All regions",
        )))
        .child(control().child(ui::select::select_field(
            "Channel",
            items("All channels", CHANNELS),
            ws.channel,
            "All channels",
        )))
        .child(view().flex_grow(2.0).basis(px(220.0)).child(
            ui::field::text_field(ws.search, "Search customer or order").label("Search orders"),
        ))
        .child(ui::button::button_with(
            "Export CSV",
            ButtonVariant::Outline,
            ButtonSize::Medium,
            move || ws.shown() != Preview::Live,
            Some("Export CSV"),
            move || ws.export(),
        ))
}

/// The switches that force each state, for designing against them.
fn previews(ws: Workspace) -> impl IntoElement {
    let switch = move |label: &'static str, kind: Preview| {
        ui::controls::switch_row_with(
            label,
            move || ws.preview.get() == kind,
            move |on| ws.preview.set(if on { kind } else { Preview::Live }),
            label,
        )
    };
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap_4()
        .child(
            text("Preview")
                .text_xs()
                .font_weight(FontWeight::MEDIUM)
                .text_color(move || theme().muted_foreground),
        )
        .child(switch("Loading", Preview::Loading))
        .child(switch("Empty", Preview::Empty))
        .child(switch("Error", Preview::Error))
}

/// A centered message card with one action: the empty and error states.
fn message(
    id: &'static str,
    heading: &'static str,
    detail: &'static str,
    action: &'static str,
    run: impl Fn() + 'static,
) -> impl IntoElement {
    ui::layout::card()
        .test_id(id)
        .items_center()
        .py_10()
        .gap_2()
        .child(ui::text::section_title(heading))
        .child(ui::text::muted(detail))
        .child(view().pt_2().child(ui::button::button_with(
            action,
            ButtonVariant::Secondary,
            ButtonSize::Medium,
            false,
            None,
            run,
        )))
}

/// The data, or the state that stands in for it.
fn body(ws: Workspace) -> impl IntoElement {
    let shown = computed(move || ws.shown());
    dynamic(move || {
        let body = view().gap_4();
        match shown.get() {
            Preview::Live => body
                .child(kpis::kpi_grid(ws))
                .child(charts::chart_row(ws))
                .child(table::orders_table(ws)),
            Preview::Loading => body
                .test_id("analytics-loading")
                .label("Loading analytics")
                .child(kpis::kpi_skeletons())
                .child(charts::chart_skeletons())
                .child(table::table_skeleton()),
            Preview::Empty => body.child(message(
                "analytics-empty",
                "No orders match",
                "Try a wider range, another segment or a shorter search.",
                "Clear filters",
                move || ws.clear_filters(),
            )),
            Preview::Error => body.child(message(
                "analytics-error",
                "Could not load analytics",
                "The reporting service did not answer. Your filters are kept.",
                "Retry",
                move || ws.retry(),
            )),
        }
    })
}

/// The page.
pub fn analytics_page() -> impl IntoElement {
    let ws = Workspace::new();
    view()
        .flex_1()
        .bg(move || theme().background)
        .child(
            ui::layout::page_scroll(0.0).child(
                ui::layout::page_body()
                    .child(ui::text::page_intro(
                        "Analytics",
                        "Revenue, orders and customers across regions and channels.",
                    ))
                    .child(view().gap_3().child(filters(ws)).child(previews(ws)))
                    .child(body(ws)),
            ),
        )
        .child(ui::sheet::sheet_of(
            ws.sheet_open,
            Placement::Right,
            move || detail::detail(ws).into_element(),
        ))
}
