//! A searchable, sectioned list that loads lazily: companies under
//! industry headers, filtered as you type, the next page loaded
//! as the list nears its end.

use std::time::Duration;

use crate::store::locale::text as tr;

use super::basics::filled;
use super::*;

const PREFIXES: [&str; 12] = [
    "Apex",
    "Beacon",
    "Cedar",
    "Dunhill",
    "Everline",
    "Fathom",
    "Granite",
    "Harbor",
    "Ironwood",
    "Juniper",
    "Kestrel",
    "Lakeshore",
];
const SUFFIXES: [&str; 10] = [
    "Systems",
    "Labs",
    "Holdings",
    "Logistics",
    "Energy",
    "Robotics",
    "Foods",
    "Media",
    "Materials",
    "Analytics",
];
const INDUSTRIES: [&str; 4] = ["Energy", "Finance", "Healthcare", "Software"];
/// Every company there is; the list holds the pages loaded so far.
pub(super) const TOTAL: usize = 120;
pub(super) const PAGE: usize = 40;

/// A row of the list: an industry's header or a company.
#[derive(Clone, PartialEq, Debug)]
pub(super) enum Row {
    Header(&'static str, usize),
    Company { name: String, change: f32 },
}

fn company(at: usize) -> (String, &'static str, f32) {
    let name = format!("{} {}", PREFIXES[at % 12], SUFFIXES[(at / 12) % 10]);
    let change = ((at * 37) % 200) as f32 / 10.0 - 10.0;
    (name, INDUSTRIES[at % INDUSTRIES.len()], change)
}

/// The first `loaded` companies matching `query`, by industry, each
/// industry under a header with its count.
pub(super) fn rows(query: &str, loaded: usize) -> Vec<Row> {
    let query = query.trim().to_lowercase();
    let mut out = Vec::new();
    for industry in INDUSTRIES {
        let matching: Vec<(String, f32)> = (0..loaded.min(TOTAL))
            .map(company)
            .filter(|(name, of, _)| *of == industry && name.to_lowercase().contains(&query))
            .map(|(name, _, change)| (name, change))
            .collect();
        if matching.is_empty() {
            continue;
        }
        out.push(Row::Header(industry, matching.len()));
        out.extend(
            matching
                .into_iter()
                .map(|(name, change)| Row::Company { name, change }),
        );
    }
    out
}

/// The key of an industry's name to read.
fn industry_name(industry: &str) -> &'static str {
    match industry {
        "Energy" => "gallery.company_list.energy",
        "Finance" => "gallery.company_list.finance",
        "Healthcare" => "gallery.company_list.healthcare",
        _ => "gallery.company_list.software",
    }
}

fn row_view(row: Row) -> AnyElement {
    match row {
        Row::Header(industry, count) => view()
            .flex_row()
            .px_3()
            .py_1p5()
            .bg(move || theme().muted)
            .child(text::label(move || {
                format!("{} · {count}", tr(industry_name(industry))())
            }))
            .into_element(),
        Row::Company { name, change } => view()
            .flex_row()
            .items_center()
            .px_3()
            .min_h(px(44.0))
            .border_b_1()
            .border_color(move || theme().border)
            .child(view().flex_1().child(text::body(name)))
            .child(
                text(format!("{change:+.1} %"))
                    .text_sm()
                    .tabular_nums()
                    .text_color(move || {
                        if change >= 0.0 {
                            crate::ui::tokens::up()
                        } else {
                            crate::ui::tokens::down()
                        }
                    }),
            )
            .into_element(),
    }
}

pub(super) fn company_list_section() -> impl IntoElement {
    let query = signal(String::new());
    let loaded = signal(PAGE);
    let loading = signal(false);
    let shown = computed(move || query.with(|q| rows(q, loaded.get())));
    let load_more = move || {
        if loading.get_untracked() || loaded.get_untracked() >= TOTAL {
            return;
        }
        loading.set(true);
        set_timeout(Duration::from_millis(600), move || {
            batch(|| {
                loaded.update(|n| *n = (*n + PAGE).min(TOTAL));
                loading.set(false);
            })
        });
    };
    let companies = move || {
        shown.with(|rows| {
            rows.iter()
                .filter(|r| matches!(r, Row::Company { .. }))
                .count()
        })
    };
    layout::section(
        tr("gallery.company_list.title"),
        view()
            .flex_col()
            .gap_2()
            .child(
                field::text_field(query, tr("gallery.company_list.search")())
                    .placeholder(tr("gallery.company_list.search"))
                    .test_id("company-search"),
            )
            .child(text::muted(move || {
                let counts = filled(
                    "gallery.company_list.counts",
                    &[
                        ("shown", companies().to_string()),
                        ("loaded", loaded.get().to_string()),
                        ("total", TOTAL.to_string()),
                    ],
                );
                if loading.get() {
                    format!("{counts}{}", tr("gallery.company_list.loading_more")())
                } else {
                    counts
                }
            }))
            .child(
                view()
                    .h(px(320.0))
                    .rounded(move || theme().radius)
                    .border_1()
                    .border_color(move || theme().border)
                    .overflow_hidden()
                    .child(
                        virtual_list(
                            move || shown.with(Vec::len),
                            move |at| {
                                dynamic(move || {
                                    shown
                                        .with(|rows| rows.get(at.index()).cloned())
                                        .map(row_view)
                                })
                            },
                        )
                        .keys(move || {
                            shown.with(|rows| {
                                rows.iter()
                                    .map(|row| match row {
                                        Row::Header(industry, _) => format!("h-{industry}"),
                                        Row::Company { name, .. } => format!("c-{name}"),
                                    })
                                    .collect::<Vec<_>>()
                            })
                        })
                        .estimated_item_size(px(44.0))
                        .on_load_more(move |_: &()| load_more())
                        .load_more_threshold(0.5)
                        .test_id("company-list")
                        .flex_1()
                        .footer(
                            view().items_center().py_3().child(
                                when(
                                    move || loaded.get() >= TOTAL,
                                    || text::muted(tr("gallery.company_list.all_loaded")),
                                )
                                .otherwise(move || {
                                    button::button_with(
                                        move || {
                                            tr(if loading.get() {
                                                "gallery.company_list.loading"
                                            } else {
                                                "gallery.company_list.load_more"
                                            })()
                                        },
                                        button::ButtonVariant::Ghost,
                                        button::ButtonSize::Small,
                                        move || loading.get(),
                                        Some("Load more companies"),
                                        load_more,
                                    )
                                }),
                            ),
                        ),
                    ),
            ),
    )
}

#[cfg(test)]
mod tests {
    use super::{Row, rows};

    #[test]
    fn rows_group_the_loaded_matches_under_their_industries() {
        let all = rows("", 8);
        assert_eq!(all.len(), 12);
        assert_eq!(all[0], Row::Header("Energy", 2));
        let hits = rows("apex", 120);
        let companies = hits
            .iter()
            .filter(|r| matches!(r, Row::Company { .. }))
            .count();
        assert_eq!(companies, 10);
        assert!(rows("zzz", 120).is_empty());
    }
}
