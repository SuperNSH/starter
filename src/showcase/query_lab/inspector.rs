//! The cache devtools: summary figures, a registry of every lab key the
//! client holds (filtered by status, sorted by key, status, age or hits,
//! each with its policy, hits, retries and freshness and buttons to
//! invalidate or remove it), the mutations, and the bulk actions. Every
//! figure comes from the client's diagnostics.

use nsh_base::theme;
use nsh_core::prelude::*;
use nsh_query::{
    MutationStatus, QueryDiagnostic, QueryKey, QueryStatus, query_client, use_diagnostics,
    use_is_fetching,
};

use super::parts::{Clock, action, actions, age, key, lab_card, note, status_badge, tf, tr};
use super::registry::{self, FILTERS, RegistrySort, filter_label};
use crate::store::locale;
use crate::ui;

/// The lab's keys, as the diagnostics join them.
const PREFIX: &str = "lab::";

/// A diagnostics key (`lab::todos`) back as a query key.
fn parse(joined: &str) -> QueryKey {
    QueryKey::new(joined.split("::"))
}

/// A small text button acting on one key; `label` is a string key.
fn key_button(
    label: &'static str,
    name: String,
    destructive: bool,
    run: impl Fn() + 'static,
) -> impl IntoElement {
    nsh_base::button()
        .on_press(run)
        .accessibility_label(name)
        .px_2()
        .py_1()
        .rounded_sm()
        .hover(|s| s.bg(move || theme().accent))
        .active(|s| s.opacity(0.7))
        .child(text(locale::text(label)).text_xs().text_color(move || {
            if destructive {
                theme().destructive
            } else {
                theme().primary
            }
        }))
}

/// One registry row: the key, its status and figures, and its buttons.
fn entry(clock: Clock, query: ReadSignal<QueryDiagnostic>) -> impl IntoElement {
    let joined = query.with_untracked(|q| q.key.clone());
    let state = {
        let joined = joined.clone();
        move || {
            clock.now();
            query_client().get_query_state(parse(&joined))
        }
    };
    let (invalidate, remove) = (parse(&joined), parse(&joined));
    view()
        .gap_1()
        .py_2()
        .border_t_1()
        .border_color(move || theme().border)
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .justify_between()
                .gap_2()
                .child(
                    view()
                        .flex_row()
                        .items_center()
                        .gap_2()
                        .child(ui::text::code(joined.clone()))
                        .child(status_badge(move || query.with(|q| q.status))),
                )
                .child(
                    view()
                        .flex_row()
                        .gap_1()
                        .child(key_button(
                            "query_lab.invalidate",
                            format!("Invalidate {joined}"),
                            false,
                            move || query_client().invalidate(invalidate.clone()),
                        ))
                        .child(key_button(
                            "query_lab.remove",
                            format!("Remove {joined}"),
                            true,
                            move || query_client().remove(remove.clone()),
                        )),
                ),
        )
        .child(note(move || {
            query.with(|q| {
                let hits = if q.cache_hits == 1 {
                    tf!("query_lab.inspector.hit", n = q.cache_hits)
                } else {
                    tf!("query_lab.inspector.hits", n = q.cache_hits)
                };
                let retries = if q.retry_count == 1 {
                    tf!("query_lab.inspector.retry", n = q.retry_count)
                } else {
                    tf!("query_lab.inspector.retries", n = q.retry_count)
                };
                format!("{} · {hits} · {retries}", q.cache_policy)
            })
        }))
        .child(note(move || match state() {
            Some(s) => {
                let observers = if s.observers == 1 {
                    tf!("query_lab.inspector.observer", n = s.observers)
                } else {
                    tf!("query_lab.inspector.observers", n = s.observers)
                };
                tf!(
                    "query_lab.inspector.state",
                    fresh = tr(if s.is_stale {
                        "query_lab.stale"
                    } else {
                        "query_lab.fresh"
                    }),
                    age = age(clock.now(), s.data_updated_at),
                    observers = observers
                )
            }
            None => tr("query_lab.inspector.removed"),
        }))
}

/// One summary figure: its value over its label (a string key).
fn tile(id: &'static str, label: &'static str, value: impl Fn() -> String + 'static) -> View {
    view()
        .test_id(id)
        .flex_grow(1.0)
        .basis(px(96.0))
        .gap_1()
        .p_3()
        .rounded(move || theme().radius)
        .bg(move || theme().muted)
        .child(
            text(value)
                .text_lg()
                .font_weight(FontWeight::SEMIBOLD)
                .tabular_nums()
                .text_color(move || theme().foreground),
        )
        .child(
            text(locale::text(label))
                .text_xs()
                .text_color(move || theme().muted_foreground),
        )
}

/// A row of choices, one selected; `title` and `label` give string keys,
/// `name` each button's name.
fn choices<T: Copy + PartialEq + 'static>(
    title: &'static str,
    options: &'static [T],
    label: fn(T) -> &'static str,
    name: fn(T) -> &'static str,
    current: Signal<T>,
) -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap_2()
        .child(note(move || tr(title)))
        .children(options.iter().map(move |&option| {
            ui::button::choice_button(
                locale::text(label(option)),
                name(option),
                move || current.get() == option,
                false,
                move || current.set(option),
            )
            .into_element()
        }))
}

fn filter_name(filter: Option<QueryStatus>) -> &'static str {
    match filter {
        None => "Show all statuses",
        Some(QueryStatus::Success) => "Show success",
        Some(QueryStatus::Failure) => "Show failed",
        Some(QueryStatus::Cancelled) => "Show cancelled",
        Some(_) => "Show loading",
    }
}

fn sort_name(sort: RegistrySort) -> &'static str {
    match sort {
        RegistrySort::Key => "Sort by key",
        RegistrySort::Status => "Sort by status",
        RegistrySort::Age => "Sort by age",
        RegistrySort::Hits => "Sort by hits",
    }
}

/// The string key of a mutation's status in the log.
fn mutation_label(status: MutationStatus) -> &'static str {
    match status {
        MutationStatus::Idle => "query_lab.inspector.idle",
        MutationStatus::Loading => "query_lab.inspector.running",
        MutationStatus::Success => "query_lab.inspector.succeeded",
        MutationStatus::Failure => "query_lab.inspector.failed",
    }
}

/// The inspector card.
pub fn inspector_card(clock: Clock) -> impl IntoElement {
    let diagnostics = use_diagnostics();
    let server = super::api::server();
    let fetching = use_is_fetching(key([]));
    let filter = signal(None::<QueryStatus>);
    let sort = signal(RegistrySort::default());
    let summary = computed(move || diagnostics.with(|d| registry::summary(d, PREFIX)));
    let rows = computed(move || {
        let (filter, sort) = (filter.get(), sort.get());
        diagnostics.with(|d| registry::registry(&d.queries, PREFIX, filter, sort))
    });
    let figure = move |f: fn(registry::Summary) -> usize| move || f(summary.get()).to_string();
    lab_card(
        "query_lab-inspector",
        "query_lab.inspector.title",
        "query_lab.inspector.note",
    )
    .child(
        view()
            .flex_row()
            .flex_wrap()
            .gap_2()
            .child(tile(
                "query_lab-total",
                "query_lab.inspector.queries",
                figure(|s| s.queries),
            ))
            .child(tile(
                "query_lab-fetching",
                "query_lab.inspector.fetching",
                move || fetching.get().to_string(),
            ))
            .child(tile(
                "query_lab-failed",
                "query_lab.filter.failed",
                figure(|s| s.failed),
            ))
            .child(tile(
                "query_lab-cached",
                "query_lab.inspector.cached",
                figure(|s| s.cached),
            ))
            .child(tile(
                "query_lab-mutations",
                "query_lab.inspector.mutations",
                figure(|s| s.mutations),
            )),
    )
    .child(note(move || {
        let s = summary.get();
        tf!(
            "query_lab.inspector.totals",
            hits = s.hits,
            retries = s.retries,
            requests = server.with(|s| s.requests)
        )
    }))
    .child(choices(
        "query_lab.sort.status",
        &FILTERS,
        filter_label,
        filter_name,
        filter,
    ))
    .child(choices(
        "query_lab.inspector.sort",
        &RegistrySort::ALL,
        RegistrySort::label,
        sort_name,
        sort,
    ))
    .child(view().test_id("query_lab-registry").child(each(
        move || rows.get(),
        |q: &QueryDiagnostic| q.key.clone(),
        move |q: ReadSignal<QueryDiagnostic>, _| entry(clock, q),
    )))
    .child(when(
        move || rows.with(|r| r.is_empty()),
        || note(|| tr("query_lab.inspector.no_match")),
    ))
    .child(ui::text::label(locale::text(
        "query_lab.inspector.mutations",
    )))
    .child(
        view()
            .test_id("query_lab-mutation-log")
            .child(dynamic(move || {
                let lines: Vec<String> = diagnostics.with(|d| {
                    d.mutations
                        .iter()
                        .map(|m| {
                            tf!(
                                "query_lab.inspector.mutation_line",
                                key = m
                                    .key
                                    .clone()
                                    .unwrap_or_else(|| tr("query_lab.inspector.anonymous")),
                                status = tr(mutation_label(m.status)),
                                retries = m.retry_count
                            )
                        })
                        .collect()
                });
                if lines.is_empty() {
                    return note(|| tr("query_lab.inspector.no_mutation")).into_element();
                }
                view()
                    .gap_1()
                    .children(
                        lines
                            .into_iter()
                            .map(|line| note(move || line.clone()).into_element()),
                    )
                    .into_element()
            })),
    )
    .child(actions([
        action(
            locale::text("query_lab.inspector.invalidate_all"),
            "Invalidate all lab keys",
            false,
            || query_client().invalidate(key([])),
        ),
        action(
            locale::text("query_lab.inspector.cancel_all"),
            "Cancel all lab loads",
            false,
            || query_client().cancel(key([])),
        ),
        action(
            locale::text("query_lab.inspector.remove_all"),
            "Remove all lab keys",
            false,
            || query_client().remove(key([])),
        ),
        action(
            locale::text("query_lab.inspector.reset_all"),
            "Reset all lab keys",
            false,
            || {
                query_client().reset_queries(key([]));
                query_client().get_mutation_cache().clear();
            },
        ),
    ]))
}
