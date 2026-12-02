//! Queries that follow other state: one that waits for another's answer,
//! a paged list that keeps the last page up while the next loads, and an
//! infinite list that loads more on request.

use nsh_core::prelude::*;
use nsh_query::{
    InfiniteQuery, InfiniteQueryOptions, Query, QueryKey, use_infinite_query, use_query_by,
};

use super::api::{self, FeedPage, LabError, Page, USERS, User};
use super::parts::{self, action, actions, key, lab_card, note, readout, status_badge, tf, tr};
use crate::store::locale;
use crate::ui;

/// The number after `lab`, `<name>` in a key, which the fetchers read.
fn number(key: &QueryKey) -> u32 {
    key.parts()
        .get(2)
        .and_then(|part| part.parse().ok())
        .unwrap_or(0)
}

/// The dependent queries' card.
pub fn dependent_card() -> impl IntoElement {
    let user_id = signal(1_u32);
    let user: Query<User, LabError> = use_query_by(
        move || key(["user", &user_id.get().to_string()]),
        parts::options(),
        |ctx| api::user(number(&ctx.key)),
    );
    let loaded = move || user.data().map(|u| u.id);
    let projects: Query<Vec<String>, LabError> = use_query_by(
        // Until A answers, B observes a placeholder key it never loads.
        move || {
            key([
                "projects",
                &loaded().map_or("none".to_owned(), |id| id.to_string()),
            ])
        },
        parts::options().enabled(move || loaded().is_some()),
        |ctx| api::projects(number(&ctx.key)),
    );
    lab_card(
        "query_lab-dependent",
        "query_lab.dependent.title",
        "query_lab.dependent.note",
    )
    .child(
        view()
            .flex_row()
            .flex_wrap()
            .gap_2()
            .children(USERS.iter().enumerate().map(|(at, name)| {
                let id = at as u32 + 1;
                ui::button::choice_button(
                    *name,
                    name,
                    move || user_id.get() == id,
                    false,
                    move || user_id.set(id),
                )
            })),
    )
    .child(
        view()
            .flex_row()
            .items_center()
            .gap_2()
            .child(note(|| tr("query_lab.dependent.user")))
            .child(status_badge(move || user.status()))
            .child(note(move || {
                user.data().map(|u| u.name.to_owned()).unwrap_or_default()
            })),
    )
    .child(
        view()
            .flex_row()
            .items_center()
            .gap_2()
            .child(note(|| tr("query_lab.dependent.projects")))
            .child(status_badge(move || projects.status())),
    )
    .child(readout("query_lab-projects", move || {
        if !projects.is_enabled() {
            tr("query_lab.dependent.waiting")
        } else {
            match projects.data() {
                Some(list) => list.join(", "),
                None => tr("query_lab.dependent.loading"),
            }
        }
    }))
}

/// The paged list's card.
pub fn paged_card() -> impl IntoElement {
    let page = signal(1_u32);
    let query: Query<Page, LabError> = use_query_by(
        move || key(["page", &page.get().to_string()]),
        parts::options().keep_previous_data(),
        |ctx| api::page(number(&ctx.key)),
    );
    let showing = move || query.data().map(|p| p.number);
    lab_card(
        "query_lab-paged",
        "query_lab.paged.title",
        "query_lab.paged.note",
    )
    .child(
        view()
            .flex_row()
            .items_center()
            .gap_2()
            .child(status_badge(move || query.status()))
            .child(note(move || {
                if query.is_placeholder_data() {
                    tf!(
                        "query_lab.paged.showing",
                        shown = showing().unwrap_or(1),
                        next = page.get()
                    )
                } else {
                    tf!("query_lab.paged.page", n = page.get(), of = api::PAGES)
                }
            })),
    )
    .child(readout("query_lab-page-items", move || {
        query
            .data()
            .map(|p| p.items.join(", "))
            .unwrap_or_else(|| tr("query_lab.loading"))
    }))
    .child(actions([
        action(
            locale::text("query_lab.paged.previous"),
            "Previous lab page",
            move || page.get() <= 1,
            move || page.update(|p| *p = p.saturating_sub(1).max(1)),
        ),
        action(
            locale::text("query_lab.paged.next"),
            "Next lab page",
            move || page.get() >= api::PAGES,
            move || page.update(|p| *p = (*p + 1).min(api::PAGES)),
        ),
    ]))
}

/// The infinite list's card.
pub fn infinite_card() -> impl IntoElement {
    let feed: InfiniteQuery<u32, FeedPage, LabError> = use_infinite_query(
        key(["feed"]),
        InfiniteQueryOptions::new(0_u32, |page: &FeedPage| page.next),
        |cursor, _| api::feed(cursor),
    );
    let entries = move || {
        feed.pages()
            .iter()
            .flat_map(|page| page.items.clone())
            .collect::<Vec<_>>()
    };
    lab_card(
        "query_lab-infinite",
        "query_lab.infinite.title",
        "query_lab.infinite.note",
    )
    .child(note(move || {
        let counts = tf!(
            "query_lab.infinite.counts",
            pages = feed.page_count(),
            entries = entries().len()
        );
        if feed.has_next_page() {
            counts
        } else {
            format!("{counts}{}", tr("query_lab.infinite.end"))
        }
    }))
    .child(view().flex_row().flex_wrap().gap_1().child(each(
        entries,
        |entry: &String| entry.clone(),
        |entry: ReadSignal<String>, _| {
            ui::layout::badge(move || entry.get(), ui::layout::BadgeTone::Neutral)
        },
    )))
    .child(actions([action(
        locale::text("query_lab.infinite.more"),
        "Load more entries",
        move || !feed.has_next_page() || feed.is_fetching_next_page(),
        move || feed.fetch_next_page(),
    )]))
}
