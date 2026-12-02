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

use super::parts::{Clock, action, actions, age, key, lab_card, note, status_badge};
use super::registry::{self, FILTERS, RegistrySort, filter_label};
use crate::ui;

/// The lab's keys, as the diagnostics join them.
const PREFIX: &str = "lab::";

/// A diagnostics key (`lab::todos`) back as a query key.
fn parse(joined: &str) -> QueryKey {
    QueryKey::new(joined.split("::"))
}

/// A small text button acting on one key.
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
        .child(text(label).text_xs().text_color(move || {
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
                            "Invalidate",
                            format!("Invalidate {joined}"),
                            false,
                            move || query_client().invalidate(invalidate.clone()),
                        ))
                        .child(key_button(
                            "Remove",
                            format!("Remove {joined}"),
                            true,
                            move || query_client().remove(remove.clone()),
                        )),
                ),
        )
        .child(note(move || {
            query.with(|q| {
                format!(
                    "{} · {} hit{} · {} retr{}",
                    q.cache_policy,
                    q.cache_hits,
                    if q.cache_hits == 1 { "" } else { "s" },
                    q.retry_count,
                    if q.retry_count == 1 { "y" } else { "ies" },
                )
            })
        }))
        .child(note(move || match state() {
            Some(s) => format!(
                "{} · data {} · {} observer{}",
                if s.is_stale { "stale" } else { "fresh" },
                age(clock.now(), s.data_updated_at),
                s.observers,
                if s.observers == 1 { "" } else { "s" }
            ),
            None => "removed".to_owned(),
        }))
}

/// One summary figure: its value over its label.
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
            text(label)
                .text_xs()
                .text_color(move || theme().muted_foreground),
        )
}

/// A row of choices, one selected; `name` prefixes each button's name.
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
        .child(note(move || title.to_owned()))
        .children(options.iter().map(move |&option| {
            ui::button::choice_button(
                label(option),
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

fn mutation_label(status: MutationStatus) -> &'static str {
    match status {
        MutationStatus::Idle => "idle",
        MutationStatus::Loading => "running",
        MutationStatus::Success => "succeeded",
        MutationStatus::Failure => "failed",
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
        "Cache devtools",
        "Every lab key the client holds, live: status, policy, hits, retries, age and observers.",
    )
    .child(
        view()
            .flex_row()
            .flex_wrap()
            .gap_2()
            .child(tile("query_lab-total", "Queries", figure(|s| s.queries)))
            .child(tile("query_lab-fetching", "Fetching", move || {
                fetching.get().to_string()
            }))
            .child(tile("query_lab-failed", "Failed", figure(|s| s.failed)))
            .child(tile(
                "query_lab-cached",
                "Cache entries",
                figure(|s| s.cached),
            ))
            .child(tile(
                "query_lab-mutations",
                "Mutations",
                figure(|s| s.mutations),
            )),
    )
    .child(note(move || {
        let s = summary.get();
        format!(
            "{} cache hits · {} retries · {} requests served",
            s.hits,
            s.retries,
            server.with(|s| s.requests)
        )
    }))
    .child(choices(
        "Status",
        &FILTERS,
        filter_label,
        filter_name,
        filter,
    ))
    .child(choices(
        "Sort",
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
        || note(|| "No lab key matches the filter".to_owned()),
    ))
    .child(ui::text::label("Mutations"))
    .child(
        view()
            .test_id("query_lab-mutation-log")
            .child(dynamic(move || {
                let lines: Vec<String> = diagnostics.with(|d| {
                    d.mutations
                        .iter()
                        .map(|m| {
                            format!(
                                "{}: {}, {} retries",
                                m.key.as_deref().unwrap_or("anonymous"),
                                mutation_label(m.status),
                                m.retry_count
                            )
                        })
                        .collect()
                });
                if lines.is_empty() {
                    return note(|| "No mutation cached".to_owned()).into_element();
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
        action("Invalidate all", "Invalidate all lab keys", false, || {
            query_client().invalidate(key([]))
        }),
        action("Cancel all", "Cancel all lab loads", false, || {
            query_client().cancel(key([]))
        }),
        action("Remove all", "Remove all lab keys", false, || {
            query_client().remove(key([]))
        }),
        action("Reset all", "Reset all lab keys", false, || {
            query_client().reset_queries(key([]));
            query_client().get_mutation_cache().clear();
        }),
    ]))
}
