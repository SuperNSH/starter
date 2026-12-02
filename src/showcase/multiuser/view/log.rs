//! The op log: every op the local replica merged, newest first, with its
//! stamp and what merging it did. A virtual list in the page's scroll.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::super::model::Outcome;
use super::super::session::{LogEntry, Session};
use super::peer_tint;
use crate::store::locale;
use rust_i18n::t;

fn outcome_label(outcome: Outcome) -> String {
    locale::app_locale();
    match outcome {
        Outcome::Applied => t!("multiuser.outcome.applied"),
        Outcome::Superseded(by) => t!("multiuser.outcome.lost", by = by.label()),
        Outcome::Duplicate => t!("multiuser.outcome.duplicate"),
        Outcome::Refused => t!("multiuser.outcome.refused"),
    }
    .to_string()
}

/// One row; the cell follows whichever entry it is bound to.
fn row(entry: Memo<Option<LogEntry>>) -> impl IntoElement {
    let field = move |f: fn(&LogEntry) -> String| {
        move || entry.with(|e| e.as_ref().map(f).unwrap_or_default())
    };
    let tint = move || entry.with(|e| e.as_ref().map_or(0, |e| e.tint));
    let won = move || entry.with(|e| e.as_ref().is_some_and(|e| e.outcome == Outcome::Applied));
    view()
        .flex_row()
        .items_center()
        .gap_3()
        .py_2()
        .child(
            view()
                .size(px(10.0))
                .rounded_full()
                .bg(move || peer_tint(tint())),
        )
        .child(
            text(field(|e| format!("{} {}", e.who, e.what)))
                .text_sm()
                .text_color(move || theme().foreground)
                .number_of_lines(1)
                .flex_1(),
        )
        .child(
            text(field(|e| e.stamp.label()))
                .text_xs()
                .font_family(crate::ui::text::mono_family)
                .text_color(move || theme().muted_foreground),
        )
        .child(
            text(field(|e| outcome_label(e.outcome)))
                .text_xs()
                .w(px(96.0))
                .text_color(move || {
                    if won() {
                        theme().muted_foreground
                    } else {
                        crate::ui::tokens::warning()
                    }
                }),
        )
}

pub(super) fn op_log(session: Signal<Session>) -> impl IntoElement {
    let count = computed(move || session.with(|s| s.log.len()));
    let keys =
        computed(move || session.with(|s| s.log.iter().rev().map(|e| e.seq).collect::<Vec<_>>()));
    virtual_list(
        move || count.get(),
        move |at| {
            let entry = computed(move || {
                session.with(|s| {
                    let n = s.log.len();
                    at.index()
                        .checked_add(1)
                        .and_then(|i| n.checked_sub(i))
                        .and_then(|i| s.log.get(i).cloned())
                })
            });
            row(entry)
        },
    )
    .keys(move || keys.get())
    .estimated_item_size(px(36.0))
    .separator(|| view().h(px(1.0)).bg(move || theme().border))
    .empty(
        text(locale::text("multiuser.log.empty"))
            .text_sm()
            .text_color(move || theme().muted_foreground),
    )
    .viewport(ListViewport::Parent)
    .test_id("mu-log")
}
