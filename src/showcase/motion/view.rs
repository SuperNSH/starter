use super::{drag_drop, header, reorder, scrub, shared, swipe, transform, transitions};
use nsh_base::theme;
use nsh_core::prelude::*;
use rust_i18n::t;

use super::composite::composites;
use super::reduced::calm_motion;
use super::springs::spring_tween;
use crate::store::locale;
use crate::ui;

pub fn motion_page() -> impl IntoElement {
    let calm = signal(false);
    crate::ui::layout::page_scroll(0.0)
        .test_id("motion-page-scroll")
        .bg(move || theme().background)
        .pl_safe_area()
        .pr_safe_area()
        .child(
            ui::layout::page_body()
                .child(ui::text::page_intro(
                    locale::text("motion.title"),
                    locale::text("motion.summary"),
                ))
                .child(calm_motion(calm))
                .child(spring_tween(calm))
                .child(composites(calm))
                .child(transitions::route_flip())
                .child(reorder::layout_reorder())
                .child(swipe::swipe_rows())
                .child(transform::pinch_rotate())
                .child(header::collapsing_header())
                .child(scrub::scrubber())
                .child(drag_drop::drop_reorder())
                .child(shared::shared_card()),
        )
}

pub(crate) fn section(
    title: &'static str,
    subtitle: &'static str,
    body: impl IntoElement,
) -> impl IntoElement {
    ui::layout::section(
        locale::text(title),
        view()
            .flex_col()
            .gap_2()
            .child(
                view()
                    .flex_col()
                    .gap_1()
                    .child(ui::text::muted(locale::text(subtitle))),
            )
            .child(
                view()
                    .flex_col()
                    .gap(px(12.0))
                    .p(px(14.0))
                    .rounded(move || theme().radius)
                    .border_1()
                    .border_color(move || theme().border)
                    .bg(move || theme().card)
                    .child(body),
            ),
    )
}

pub(crate) fn api_line(label: &'static str, api: &'static str) -> impl IntoElement {
    view()
        .flex_col()
        .gap_1()
        .child(ui::text::muted(locale::text(label)))
        .child(ui::text::code(api))
}

#[derive(Clone, PartialEq)]
pub(crate) struct Said {
    key: &'static str,
    values: Vec<(&'static str, String)>,
}

impl Said {
    pub(crate) fn new(key: &'static str) -> Self {
        Self {
            key,
            values: Vec::new(),
        }
    }

    pub(crate) fn with(mut self, name: &'static str, value: impl ToString) -> Self {
        self.values.push((name, value.to_string()));
        self
    }

    pub(crate) fn text(&self) -> String {
        locale::app_locale();
        self.values
            .iter()
            .fold(t!(self.key).to_string(), |text, (name, value)| {
                text.replace(&format!("%{{{name}}}"), value)
            })
    }
}

pub(crate) fn tab_bar(
    selected: impl Fn() -> usize + Copy + 'static,
    keys: &'static [&'static str],
    on_select: impl Fn(usize) + Copy + 'static,
) -> impl IntoElement {
    dynamic(move || {
        ui::tabs::tab_bar(selected, locale::static_labels(keys), on_select).into_element()
    })
}

pub(crate) fn status_line(
    test_id: &'static str,
    value: impl IntoReactive<SharedString>,
) -> impl IntoElement {
    view().test_id(test_id).child(ui::text::body(value))
}
