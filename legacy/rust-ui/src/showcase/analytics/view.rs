use nsh_base::theme;
use nsh_core::prelude::*;

use super::model::{CHANNELS, REGIONS, Range};
use super::state::{Preview, Workspace};
use super::{charts, detail, kpis, table};
use crate::store::locale;
use crate::ui::{self, button::ButtonSize, button::ButtonVariant};

const RANGE_LABELS: &[&str] = &[
    "analytics.range.7d",
    "analytics.range.30d",
    "analytics.range.90d",
];

const INDEX_VALUES: [&str; 4] = ["0", "1", "2", "3"];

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
