//! The analytics page's layout: the filter bar, the state previews, then
//! the KPIs, charts and table (or their loading, empty or error state),
//! and the detail sheet over it all.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::model::{CHANNELS, REGIONS, Range};
use super::state::{Preview, Workspace};
use super::{charts, detail, kpis, table};
use crate::store::locale;
use crate::ui::{self, button::ButtonSize, button::ButtonVariant};

/// The range tabs' translation keys, in `Range::ALL`'s order.
const RANGE_LABELS: &[&str] = &[
    "analytics.range.7d",
    "analytics.range.30d",
    "analytics.range.90d",
];

/// The select values: `all`, then each index.
const INDEX_VALUES: [&str; 4] = ["0", "1", "2", "3"];

/// A select's items: every one (translated), then each name.
fn items(all: &str, names: [&'static str; 4]) -> Vec<nsh_base::SelectItem> {
    std::iter::once(nsh_base::SelectItem::new("all", all.to_owned()))
        .chain(
            INDEX_VALUES
                .iter()
                .zip(names)
                .map(|(value, name)| ui::select::choice(value, name)),
        )
        .collect()
}

/// A select over `names` with an "all" choice, rebuilt in a new language:
/// `name` is its accessible name, `all` the key of its "all" title.
fn segment_select(
    name: &'static str,
    all: &'static str,
    names: [&'static str; 4],
    value: Signal<Option<SharedString>>,
) -> impl IntoElement {
    dynamic(move || {
        let all = locale::text(all)();
        ui::select::select_field(name, items(&all, names), value, all).into_element()
    })
}

/// The filter bar: range, region, channel, search and the export.
fn filters(ws: Workspace) -> impl IntoElement {
    let control = || view().flex_grow(1.0).basis(px(160.0));
    view()
        .flex_row()
        .flex_wrap()
        .items_end()
        .gap_3()
        .child(dynamic(move || {
            ui::tabs::tab_bar(
                move || {
                    Range::ALL
                        .iter()
                        .position(|r| *r == ws.range.get())
                        .unwrap_or(1)
                },
                locale::static_labels(RANGE_LABELS),
                move |at| ws.range.set(Range::ALL[at]),
            )
            .into_element()
        }))
        .child(control().child(segment_select(
            "Region",
            "analytics.filter.all_regions",
            REGIONS,
            ws.region,
        )))
        .child(control().child(segment_select(
            "Channel",
            "analytics.filter.all_channels",
            CHANNELS,
            ws.channel,
        )))
        .child(
            view().flex_grow(2.0).basis(px(220.0)).child(
                ui::field::text_field(ws.search, "")
                    .placeholder(locale::text("analytics.filter.search"))
                    .label("Search orders"),
            ),
        )
        .child(ui::button::button_with(
            locale::text("analytics.export"),
            ButtonVariant::Outline,
            ButtonSize::Medium,
            move || ws.shown() != Preview::Live,
            Some("Export CSV"),
            move || ws.export(),
        ))
}

/// The switches that force each state, for designing against them: `name`
/// is the switch's accessible name, `key` its label's translation.
fn previews(ws: Workspace) -> impl IntoElement {
    let switch = move |name: &'static str, key: &'static str, kind: Preview| {
        ui::controls::switch_row_with(
            locale::text(key),
            move || ws.preview.get() == kind,
            move |on| ws.preview.set(if on { kind } else { Preview::Live }),
            name,
        )
    };
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap_4()
        .child(
            text(locale::text("analytics.preview.title"))
                .text_xs()
                .font_weight(FontWeight::MEDIUM)
                .text_color(move || theme().muted_foreground),
        )
        .child(switch(
            "Loading",
            "analytics.preview.loading",
            Preview::Loading,
        ))
        .child(switch("Empty", "analytics.preview.empty", Preview::Empty))
        .child(switch("Error", "analytics.preview.error", Preview::Error))
}

/// A centered message card with one action: the empty and error states.
/// The texts are translation keys.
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
        .child(ui::text::section_title(locale::text(heading)))
        .child(ui::text::muted(locale::text(detail)))
        .child(view().pt_2().child(ui::button::button_with(
            locale::text(action),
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
                "analytics.empty.title",
                "analytics.empty.hint",
                "analytics.empty.clear",
                move || ws.clear_filters(),
            )),
            Preview::Error => body.child(message(
                "analytics-error",
                "analytics.error.title",
                "analytics.error.hint",
                "analytics.error.retry",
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
                        locale::text("analytics.title"),
                        locale::text("analytics.summary"),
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
