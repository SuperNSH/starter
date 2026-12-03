use std::time::Duration;

use nsh_base::theme;
use nsh_core::prelude::*;
use nsh_query::{QueryKey, QueryOptions, QueryStatus, RetryPolicy};

use crate::store::locale;
use crate::ui::{self, button::ButtonSize, button::ButtonVariant, layout::BadgeTone};

macro_rules! tf {
    ($key:expr $(, $name:ident = $value:expr)* $(,)?) => {{
        $crate::store::locale::app_locale();
        rust_i18n::t!($key $(, $name = $value)*).to_string()
    }};
}
pub(crate) use tf;

pub fn tr(key: &'static str) -> String {
    locale::text(key)()
}

#[derive(Clone, Copy)]
pub struct Clock(Signal<u64>);

impl Clock {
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

    pub fn now(&self) -> u64 {
        self.0.get().max(now_ms())
    }
}

fn now_ms() -> u64 {
    nsh_core::time::unix_ms() as u64
}

pub fn age(now: u64, at_ms: u64) -> String {
    if at_ms == 0 {
        return rust_i18n::t!("query_lab.never").to_string();
    }
    rust_i18n::t!("query_lab.ago", s = now.saturating_sub(at_ms) / 1000).to_string()
}

pub fn key<const N: usize>(parts: [&str; N]) -> QueryKey {
    QueryKey::new(std::iter::once("lab").chain(parts))
}

pub fn options() -> QueryOptions {
    QueryOptions::default()
        .stale_time(Duration::from_secs(30))
        .retry(RetryPolicy::no_retries())
}

pub fn lab_card(id: &'static str, title: &'static str, note: &'static str) -> View {
    ui::layout::card()
        .test_id(id)
        .flex_grow(1.0)
        .basis(px(340.0))
        .min_w(px(280.0))
        .child(
            view()
                .gap_1()
                .child(ui::text::section_title(locale::text(title)))
                .child(ui::text::muted(locale::text(note))),
        )
}

pub fn actions(items: impl IntoIterator<Item = AnyElement>) -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap_2()
        .children(items)
}

pub fn action(
    label: impl IntoReactive<SharedString>,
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

pub fn readout(id: &'static str, line: impl Fn() -> String + 'static) -> impl IntoElement {
    text(line)
        .test_id(id)
        .text_sm()
        .tabular_nums()
        .text_color(move || theme().card_foreground)
}

pub fn note(line: impl Fn() -> String + 'static) -> impl IntoElement {
    text(line)
        .text_xs()
        .tabular_nums()
        .text_color(move || theme().muted_foreground)
}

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
        let key = match status {
            QueryStatus::Idle => "query_lab.status.idle",
            QueryStatus::LoadingEmpty => "query_lab.status.loading_empty",
            QueryStatus::LoadingWithData => "query_lab.status.loading_with_data",
            QueryStatus::Success => "query_lab.status.success",
            QueryStatus::Failure => "query_lab.status.failure",
            QueryStatus::Cancelled => "query_lab.status.cancelled",
        };
        ui::layout::badge(locale::text(key), tone)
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
