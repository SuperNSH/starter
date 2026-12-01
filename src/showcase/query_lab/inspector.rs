//! The live cache inspector: every lab key the client holds, with its
//! status, data age, observers and freshness, and buttons to invalidate or
//! remove it; the counts come from the client's diagnostics.

use nsh_base::theme;
use nsh_core::prelude::*;
use nsh_query::{QueryKey, query_client, use_diagnostics, use_is_fetching};

use super::parts::{Clock, action, actions, age, key, lab_card, note};
use crate::ui;

/// A diagnostics key (`lab::todos`) back as a query key.
fn parse(joined: &str) -> QueryKey {
    QueryKey::new(joined.split("::"))
}

/// One cached key: its state now, and the buttons that act on it.
fn entry(clock: Clock, joined: ReadSignal<String>) -> impl IntoElement {
    let state = move || {
        clock.now();
        query_client().get_query_state(parse(&joined.get()))
    };
    let invalidate_name = format!("Invalidate {}", joined.get_untracked());
    let remove_name = format!("Remove {}", joined.get_untracked());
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
                .child(ui::text::code(move || joined.get()))
                .child(
                    view()
                        .flex_row()
                        .gap_1()
                        .child(
                            nsh_base::button()
                                .on_press(move || {
                                    query_client().invalidate(parse(&joined.get_untracked()))
                                })
                                .accessibility_label(invalidate_name)
                                .px_2()
                                .py_1()
                                .rounded_sm()
                                .hover(|s| s.bg(move || theme().accent))
                                .active(|s| s.opacity(0.7))
                                .child(
                                    text("Invalidate")
                                        .text_xs()
                                        .text_color(move || theme().primary),
                                ),
                        )
                        .child(
                            nsh_base::button()
                                .on_press(move || {
                                    query_client().remove(parse(&joined.get_untracked()))
                                })
                                .accessibility_label(remove_name)
                                .px_2()
                                .py_1()
                                .rounded_sm()
                                .hover(|s| s.bg(move || theme().accent))
                                .active(|s| s.opacity(0.7))
                                .child(
                                    text("Remove")
                                        .text_xs()
                                        .text_color(move || theme().destructive),
                                ),
                        ),
                ),
        )
        .child(note(move || match state() {
            Some(s) => format!(
                "{:?} · {} · data {} · {} observer{}",
                s.status,
                if s.is_stale { "stale" } else { "fresh" },
                age(clock.now(), s.data_updated_at),
                s.observers,
                if s.observers == 1 { "" } else { "s" }
            ),
            None => "removed".to_owned(),
        }))
}

/// The inspector card.
pub fn inspector_card(clock: Clock) -> impl IntoElement {
    let diagnostics = use_diagnostics();
    let server = super::api::server();
    let fetching = use_is_fetching(key([]));
    let keys = computed(move || {
        diagnostics.with(|d| {
            d.queries
                .iter()
                .map(|q| q.key.clone())
                .filter(|k| k.starts_with("lab::"))
                .collect::<Vec<_>>()
        })
    });
    lab_card(
        "query_lab-inspector",
        "Cache inspector",
        "Every lab key the client holds, live: status, freshness, age and observers.",
    )
    .child(note(move || {
        format!(
            "{} keys · {} fetching · {} mutations cached · {} requests served",
            keys.with(|k| k.len()),
            fetching.get(),
            diagnostics.with(|d| d.mutation_count),
            server.with(|s| s.requests)
        )
    }))
    .child(each(
        move || keys.get(),
        |joined: &String| joined.clone(),
        move |joined: ReadSignal<String>, _| entry(clock, joined),
    ))
    .child(actions([
        action("Invalidate all", "Invalidate all lab keys", false, || {
            query_client().invalidate(key([]))
        }),
        action("Remove all", "Remove all lab keys", false, || {
            query_client().remove(key([]))
        }),
    ]))
}
