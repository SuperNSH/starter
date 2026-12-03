use std::cmp::Ordering;

use crate::ui::table::{column as ui_column, data_table_of};
use crate::ui::text::muted;
use nsh_base::{
    DataTableAlign, DataTableColumn, DataTableRows, DataTableSelection, DataTableSort,
    DataTableSortDirection,
};
use nsh_core::prelude::*;
use rust_i18n::t;

use super::heading;
use crate::store::locale;

const ROWS: usize = 3000;

const TICKERS: [&str; 24] = [
    "AAPL", "MSFT", "NVDA", "AMZN", "GOOG", "META", "TSLA", "BRK", "JPM", "V", "MA", "UNH", "XOM",
    "LLY", "AVGO", "HD", "PG", "COST", "MRK", "ABBV", "WMT", "NFLX", "AMD", "CRM",
];

const COMPANIES: [&str; 8] = [
    "Apple",
    "Microsoft",
    "Nvidia",
    "Amazon",
    "Alphabet",
    "Meta",
    "Tesla",
    "Berkshire",
];

#[derive(Debug, Clone, PartialEq)]
pub struct Quote {
    pub symbol: String,
    pub name: String,
    pub price: f64,
    pub change: f64,
    pub open: bool,
}

pub fn quote_rows(count: usize) -> Vec<Quote> {
    (0..count)
        .map(|id| Quote {
            price: ((id * 97 + 500) % 997) as f64 / 10.0 + 10.0,
            change: ((id * 53 + 133) % 200) as f64 / 10.0 - 10.0,
            symbol: if id < TICKERS.len() {
                TICKERS[id].to_owned()
            } else {
                format!("{}-{}", TICKERS[id % TICKERS.len()], id)
            },
            name: format!("{} {}", COMPANIES[id % COMPANIES.len()], 100 + id % 900),
            open: id % 3 != 0,
        })
        .collect()
}

pub fn sort_quotes(rows: &mut [Quote], sort: &DataTableSort) {
    let dir = |o: Ordering| {
        if sort.direction == DataTableSortDirection::Descending {
            o.reverse()
        } else {
            o
        }
    };
    let tie = |a: &Quote, b: &Quote| a.symbol.cmp(&b.symbol);
    match sort.key.as_ref() {
        "name" => rows.sort_by(|a, b| dir(a.name.cmp(&b.name)).then(tie(a, b))),
        "price" => rows.sort_by(|a, b| {
            dir(a.price.partial_cmp(&b.price).unwrap_or(Ordering::Equal)).then(tie(a, b))
        }),
        "change" => rows.sort_by(|a, b| {
            dir(a.change.partial_cmp(&b.change).unwrap_or(Ordering::Equal)).then(tie(a, b))
        }),
        _ => {}
    }
}

fn table_rows(sort: Option<&DataTableSort>) -> DataTableRows {
    let mut rows = quote_rows(ROWS);
    if let Some(sort) = sort {
        sort_quotes(&mut rows, sort);
    }
    DataTableRows::new(rows.len())
        .texts("symbol", rows.iter().map(|q| q.symbol.as_str()))
        .texts("name", rows.iter().map(|q| q.name.as_str()))
        .numbers("price", rows.iter().map(|q| q.price))
        .numbers("change", rows.iter().map(|q| q.change))
        .bools("open", rows.iter().map(|q| q.open))
}

fn sort_note(sort: Option<&DataTableSort>) -> String {
    locale::app_locale();
    match sort {
        None => t!("lists.quotes.unsorted", rows = ROWS).to_string(),
        Some(sort) => {
            let by = match sort.key.as_ref() {
                "name" => "lists.quotes.by_name",
                "price" => "lists.quotes.by_price",
                "change" => "lists.quotes.by_change",
                _ => "lists.quotes.by_column",
            };
            let direction = match sort.direction {
                DataTableSortDirection::Ascending => "lists.quotes.ascending",
                DataTableSortDirection::Descending => "lists.quotes.descending",
            };
            t!(
                "lists.quotes.sorted",
                rows = ROWS,
                by = t!(by),
                direction = t!(direction)
            )
            .to_string()
        }
    }
}

fn columns() -> Vec<DataTableColumn> {
    vec![
        column(
            "symbol",
            "lists.quotes.symbol",
            100.0,
            DataTableAlign::Start,
            false,
        ),
        column(
            "name",
            "lists.quotes.name",
            200.0,
            DataTableAlign::Start,
            true,
        ),
        column(
            "price",
            "lists.quotes.price",
            100.0,
            DataTableAlign::End,
            true,
        ),
        column(
            "change",
            "lists.quotes.change",
            100.0,
            DataTableAlign::End,
            true,
        ),
        column(
            "open",
            "lists.quotes.open",
            80.0,
            DataTableAlign::Center,
            false,
        ),
    ]
}

fn column(
    key: &'static str,
    title: &'static str,
    width: f32,
    align: DataTableAlign,
    sortable: bool,
) -> DataTableColumn {
    let mut column = ui_column(key, "", width);
    column.title = Some(locale::text(title)().into());
    column.align = align;
    column.sortable = sortable;
    column.fixed = (key == "symbol").into();
    column
}

#[component]
pub fn QuotesDemo() -> impl IntoElement {
    let sort = signal::<Option<DataTableSort>>(None);
    let rows = signal_with(table_rows(None), SignalEquals::Never);
    let selection = signal(None::<DataTableSelection>);
    let on_sort = move |next: &Option<DataTableSort>| {
        sort.set(next.clone());
        rows.set(table_rows(next.as_ref()));
    };
    let initial = table_rows(None);
    view()
        .flex_1()
        .gap_2()
        .pb_4()
        .child(
            heading("lists.quotes.title").child(muted(move || -> SharedString {
                sort_note(sort.get().as_ref()).into()
            })),
        )
        .child(
            data_table_of(columns(), initial)
                .columns(columns)
                .data(move || rows.get())
                .accessibility_label("Quotes")
                .sort(move || sort.get())
                .selection(move || selection.get())
                .on_sort_change(on_sort)
                .on_selection_change(move |picked: &Option<DataTableSelection>| {
                    selection.set(*picked)
                })
                .flex_1(),
        )
}
