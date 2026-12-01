//! The lab's shared pieces: a feature card, a row of actions, a readout
//! line, a query's status badge, and the clock the ages read.

use std::time::Duration;

use nsh_base::theme;
use nsh_core::prelude::*;
use nsh_query::{QueryKey, QueryOptions, QueryStatus, RetryPolicy};

use crate::ui::{self, button::ButtonSize, button::ButtonVariant, layout::BadgeTone};

/// The engine's clock in milliseconds, ticking once a second so ages and
/// freshness verdicts follow it; the queries' own stamps use the same one.
#[derive(Clone, Copy)]
pub struct Clock(Signal<u64>);

impl Clock {
    /// A ticking clock owned by the caller.
    pub fn start() -> Self {
        let now = signal(now_ms());
        drop(spawn(async move {
            loop {
                timer(Duration::from_secs(1)).await;
                now.set(now_ms());
            }
        }));
        Clock(now)
    }

    /// Now, in milliseconds. Tracked.
    pub fn now(&self) -> u64 {
        self.0.get().max(now_ms())
    }
}

fn now_ms() -> u64 {
    nsh_core::time::unix_ms() as u64
}

/// How long ago `at_ms` was, for reading: `4 s ago`.
pub fn age(now: u64, at_ms: u64) -> String {
    if at_ms == 0 {
        return "never".to_owned();
    }
    format!("{} s ago", now.saturating_sub(at_ms) / 1000)
}

/// A lab key: `lab` and the parts after it.
pub fn key<const N: usize>(parts: [&str; N]) -> QueryKey {
    QueryKey::new(std::iter::once("lab").chain(parts))
}

/// The lab's default options: fresh for 30 s, no retries (the retry card
/// sets its own).
pub fn options() -> QueryOptions {
    QueryOptions::default()
        .stale_time(Duration::from_secs(30))
        .retry(RetryPolicy::no_retries())
}

/// One feature's card: its title, what it shows, then the caller's children.
/// It shares a wrapping row: about 340 points, growing to fill the row.
pub fn lab_card(id: &'static str, title: &'static str, note: &'static str) -> View {
    ui::layout::card()
        .test_id(id)
        .flex_grow(1.0)
        .basis(px(340.0))
        .min_w(px(280.0))
        .child(
            view()
                .gap_1()
                .child(ui::text::section_title(title))
                .child(ui::text::muted(note)),
        )
}

/// A row of actions that wraps on narrow widths.
pub fn actions(items: impl IntoIterator<Item = AnyElement>) -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap_2()
        .children(items)
}

/// A quiet action button; `name` is what tests and screen readers use.
pub fn action(
    label: &'static str,
    name: &'static str,
    disabled: impl IntoReactive<bool>,
    run: impl Fn() + 'static,
) -> AnyElement {
    ui::button::button_with(
        label,
        ButtonVariant::Outline,
        ButtonSize::Small,
        disabled,
        Some(name),
        run,
    )
    .into_element()
}

/// A readout line, tabular so its figures do not jitter.
pub fn readout(id: &'static str, line: impl Fn() -> String + 'static) -> impl IntoElement {
    text(line)
        .test_id(id)
        .text_sm()
        .tabular_nums()
        .text_color(move || theme().card_foreground)
}

/// A small muted line.
pub fn note(line: impl Fn() -> String + 'static) -> impl IntoElement {
    text(line)
        .text_xs()
        .tabular_nums()
        .text_color(move || theme().muted_foreground)
}

/// A query status as a badge: the word, toned by what it means.
pub fn status_badge(status: impl Fn() -> QueryStatus + Copy + 'static) -> impl IntoElement {
    dynamic(move || {
        let status = status();
        let tone = match status {
            QueryStatus::Success => BadgeTone::Success,
            QueryStatus::Failure => BadgeTone::Danger,
            QueryStatus::LoadingEmpty | QueryStatus::LoadingWithData => BadgeTone::Info,
            QueryStatus::Cancelled => BadgeTone::Warning,
            QueryStatus::Idle => BadgeTone::Neutral,
        };
        ui::layout::badge(status.label(), tone)
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ages_read_in_whole_seconds() {
        assert_eq!(age(10_500, 1_000), "9 s ago");
        assert_eq!(age(10_500, 0), "never");
    }

    #[test]
    fn lab_keys_share_one_prefix() {
        assert_eq!(key(["todos"]).parts().len(), 2);
        assert_eq!(key(["todos"]).first_segment(), "lab");
    }
}
