//! Writes and the cache: an optimistic add that rolls back when the server
//! refuses, and details prefetched on hover or press, then invalidated.

use nsh_base::theme;
use nsh_core::prelude::*;
use nsh_query::{
    MutationOptions, MutationStatus, Query, query_client, use_mutation_with_context, use_query_by,
    use_query_with,
};

use super::api::{self, Detail, LabError, Todo};
use super::parts::{self, Clock, action, actions, key, lab_card, note, readout, status_badge};
use crate::ui;

/// The optimistic mutation's card.
pub fn mutation_card() -> impl IntoElement {
    let todos: Query<Vec<Todo>, LabError> =
        use_query_with(key(["todos"]), parts::options(), |_| api::todos());
    let draft = signal(String::new());
    let fail = signal(false);
    let rolled_back = signal(None::<String>);
    let add = use_mutation_with_context(
        MutationOptions::new()
            .on_mutate(move |title: &String| {
                // The row shows at once; `set_data` keeps the list before it.
                let mut next = todos.data().unwrap_or_default();
                next.push(Todo {
                    id: 0,
                    title: title.clone(),
                    pending: true,
                });
                todos.set_data(next);
                rolled_back.set(None);
            })
            .on_error_ctx(move |error: &LabError, _: &String, _: &()| {
                todos.rollback();
                rolled_back.set(Some(format!("Rolled back: {}", error.0)));
            })
            .invalidates(key(["todos"])),
        move |title: String, _| api::add_todo(title, fail.get_untracked()),
    );
    let submit = move || {
        let title = draft.get_untracked().trim().to_owned();
        if !title.is_empty() {
            draft.set(String::new());
            add.mutate(title);
        }
    };
    lab_card(
        "query_lab-mutation",
        "Optimistic mutation",
        "The new row shows before the server answers; a refusal puts the list back.",
    )
    .child(ui::controls::switch_row_with(
        "Force failure",
        move || fail.get(),
        move |on| fail.set(on),
        "Force failure",
    ))
    .child(
        view()
            .flex_row()
            .items_center()
            .gap_2()
            .child(
                view().flex_1().child(
                    ui::field::text_field(draft, "New todo")
                        .label("New todo")
                        .on_submit(move |_: &str| submit()),
                ),
            )
            .child(action("Add", "Add todo", false, submit)),
    )
    .child(each(
        move || todos.data().unwrap_or_default(),
        |todo: &Todo| (todo.id, todo.title.clone()),
        |todo: ReadSignal<Todo>, _| {
            view()
                .flex_row()
                .items_center()
                .justify_between()
                .gap_2()
                .child(ui::text::body(move || todo.with(|t| t.title.clone())))
                .child(when(
                    move || todo.with(|t| t.pending),
                    || ui::layout::badge("Saving", ui::layout::BadgeTone::Info),
                ))
        },
    ))
    .child(note(move || {
        let status = match add.status() {
            MutationStatus::Idle => "idle",
            MutationStatus::Loading => "saving",
            MutationStatus::Success => "saved",
            MutationStatus::Failure => "failed",
        };
        format!("Mutation {status}")
    }))
    .child(
        text(move || rolled_back.get().unwrap_or_default())
            .test_id("query_lab-rollback")
            .text_xs()
            .text_color(move || theme().destructive),
    )
    .child(actions([action(
        "Invalidate todos",
        "Invalidate todos",
        false,
        move || query_client().invalidate(key(["todos"])),
    )]))
}

/// The detail key of item `id`.
fn detail_key(id: u32) -> nsh_query::QueryKey {
    key(["detail", &id.to_string()])
}

/// Loads item `id`'s details into the cache, unless they are fresh.
fn prefetch(id: u32) {
    query_client().prefetch(detail_key(id), parts::options(), move |_| api::detail(id));
}

/// The prefetch and invalidation card.
pub fn prefetch_card(clock: Clock) -> impl IntoElement {
    let selected = signal(None::<u32>);
    let server = api::server();
    let detail: Query<Detail, LabError> = use_query_by(
        move || match selected.get() {
            Some(id) => detail_key(id),
            None => key(["detail", "none"]),
        },
        parts::options().enabled(move || selected.get().is_some()),
        |ctx| {
            let id = ctx
                .key
                .parts()
                .get(2)
                .and_then(|p| p.parse().ok())
                .unwrap_or(0);
            api::detail(id)
        },
    );
    let cached = move |id: u32| {
        clock.now();
        query_client()
            .get_query_state(detail_key(id))
            .is_some_and(|s| s.has_data)
    };
    lab_card(
        "query_lab-prefetch",
        "Prefetch and invalidation",
        "Hovering or pressing an item loads it ahead; invalidating reloads what is shown.",
    )
    .child(
        view()
            .flex_row()
            .flex_wrap()
            .gap_2()
            .children((1..=3_u32).map(move |id| {
                let name: &'static str = ["Item 1", "Item 2", "Item 3"][id as usize - 1];
                ui::button::choice_button(
                    move || {
                        if cached(id) {
                            format!("{name} · cached")
                        } else {
                            name.to_owned()
                        }
                    },
                    name,
                    move || selected.get() == Some(id),
                    false,
                    move || selected.set(Some(id)),
                )
                .on_mouse_enter(move |_: &MouseEvent| prefetch(id))
                .on_press_down(move || prefetch(id))
            })),
    )
    .child(
        view()
            .flex_row()
            .items_center()
            .gap_2()
            .child(status_badge(move || detail.status()))
            .child(readout("query_lab-detail", move || {
                match (selected.get(), detail.data()) {
                    (None, _) => "Pick an item".to_owned(),
                    (Some(id), Some(d)) if d.id == id => format!("Item {id}, read #{}", d.read),
                    (Some(id), _) => format!("Loading item {id}"),
                }
            })),
    )
    .child(note(move || {
        format!(
            "The server read {} details",
            server.with(|s| s.detail_reads)
        )
    }))
    .child(actions([action(
        "Invalidate details",
        "Invalidate details",
        false,
        move || query_client().invalidate(key(["detail"])),
    )]))
}
