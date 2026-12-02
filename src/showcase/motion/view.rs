//! The motion page's layout.

use super::{drag_drop, header, reorder, scrub, swipe, transform, transitions};
use nsh_base::theme;
use nsh_core::prelude::*;
// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

use super::composite::composites;
use super::reduced::calm_motion;
use super::springs::spring_tween;
use crate::store::locale;
use crate::ui;

/// The page: one scroll of sections, each a self-contained demo.
pub fn motion_page() -> impl IntoElement {
    // The page's own reduced-motion switch; the ambient `reduce_motion()`
    // is honored beside it.
    let calm = signal(false);
    crate::ui::layout::page_scroll(0.0)
        .test_id("motion-page-scroll")
        .bg(move || theme().background)
        // The sides only: UIKit insets the scroll under the header, and the
        // page body clears the tab bar.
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
                .child(drag_drop::drop_reorder()),
        )
}

/// A section: the ui section header over a card around one demo's body.
/// `title` and `subtitle` are translation keys.
pub(crate) fn section(
    title: &'static str,
    subtitle: &'static str,
    body: impl IntoElement,
) -> impl IntoElement {
    // The ui section carries the title; the body keeps its own surface.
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

/// A caption naming the API a demo uses: `label` is a translation key, the
/// API stays as written. Stacked, not a flex row: the label's measure in a
/// grow row collapses to its minimum width.
pub(crate) fn api_line(label: &'static str, api: &'static str) -> impl IntoElement {
    view()
        .flex_col()
        .gap_1()
        .child(ui::text::muted(locale::text(label)))
        .child(ui::text::code(api))
}

/// What a status line says: a translation key and the values it names
/// (`%{name}` in the text), kept apart so the line redraws in a new
/// language.
#[derive(Clone, PartialEq)]
pub(crate) struct Said {
    key: &'static str,
    values: Vec<(&'static str, String)>,
}

impl Said {
    /// The text under `key`.
    pub(crate) fn new(key: &'static str) -> Self {
        Self {
            key,
            values: Vec::new(),
        }
    }

    /// The same, with `%{name}` standing for `value`.
    pub(crate) fn with(mut self, name: &'static str, value: impl ToString) -> Self {
        self.values.push((name, value.to_string()));
        self
    }

    /// The words in the app's language. Tracked.
    pub(crate) fn text(&self) -> String {
        locale::app_locale();
        self.values
            .iter()
            .fold(t!(self.key).to_string(), |text, (name, value)| {
                text.replace(&format!("%{{{name}}}"), value)
            })
    }
}

/// The translated labels under `keys` for a tab bar, rebuilt in a new
/// language (`ui::tabs::tab_bar` takes fixed labels).
pub(crate) fn tab_bar(
    selected: impl Fn() -> usize + Copy + 'static,
    keys: &'static [&'static str],
    on_select: impl Fn(usize) + Copy + 'static,
) -> impl IntoElement {
    dynamic(move || {
        ui::tabs::tab_bar(selected, locale::static_labels(keys), on_select).into_element()
    })
}

/// A labeled status line a demo writes its end states to. `test_id` keeps
/// the sections' lines apart for the steps; the ui text is opaque, so the
/// id lands on a wrapper view.
pub(crate) fn status_line(
    test_id: &'static str,
    value: impl IntoReactive<SharedString>,
) -> impl IntoElement {
    view().test_id(test_id).child(ui::text::body(value))
}
