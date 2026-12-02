//! The gallery's layout parts: a breadcrumb, a group box, separators, a
//! responsive card grid and a split that stacks on narrow screens.

use super::*;

/// The trail: each crumb's name (what screen readers hear) and its text's key.
const CRUMBS: [(&str, &str); 4] = [
    ("Home", "gallery.layout.crumb.home"),
    ("Projects", "gallery.layout.crumb.projects"),
    ("NSH starter", "gallery.layout.crumb.starter"),
    ("Settings", "gallery.layout.crumb.settings"),
];

fn breadcrumb(depth: Signal<usize>) -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap_1()
        .label("Breadcrumb")
        .test_id("layout-breadcrumb")
        .children(CRUMBS.iter().enumerate().map(move |(at, (name, key))| {
            let current = move || depth.get() == at;
            view()
                .flex_row()
                .items_center()
                .gap_1()
                .style_when(move || at > depth.get(), |s| s.hidden())
                .child(when(move || at > 0, || text::muted("/")))
                .child(
                    nsh_base::link()
                        .current(current)
                        .on_press(move || depth.set(at))
                        .accessibility_label(*name)
                        .px_1()
                        .rounded_sm()
                        .hover(|s| s.bg(move || theme().accent))
                        .child(text(locale::text(key)).text_sm().text_color(move || {
                            if current() {
                                theme().foreground
                            } else {
                                theme().muted_foreground
                            }
                        })),
                )
        }))
}

/// A titled frame around related controls.
fn group_box(title: impl Fn() -> String + 'static, content: impl IntoElement) -> impl IntoElement {
    view()
        .gap_3()
        .p_4()
        .rounded_lg()
        .border_1()
        .border_color(move || theme().border)
        .child(text::label(title))
        .child(content)
}

/// A horizontal rule with a word in its middle.
fn labelled_separator(label: impl Fn() -> String + 'static) -> impl IntoElement {
    view()
        .flex_row()
        .items_center()
        .gap_3()
        .child(view().flex_1().h(px(1.0)).bg(move || theme().border))
        .child(text::muted(label))
        .child(view().flex_1().h(px(1.0)).bg(move || theme().border))
}

fn stat_card(title: impl IntoReactive<SharedString>, value: &'static str) -> impl IntoElement {
    layout::card()
        .flex_1()
        .min_w(px(150.0))
        .child(text::muted(title))
        .child(text::title(value))
}

pub(super) fn layout_section() -> impl IntoElement {
    let depth = signal(CRUMBS.len() - 1);
    let compact = signal(false);
    layout::section(
        heading("Layout"),
        view()
            .flex_col()
            .gap_4()
            .child(breadcrumb(depth))
            .child(text::muted(move || {
                let crumb = tf(CRUMBS[depth.get()].1, &[]);
                tf("gallery.layout.at", &[("crumb", crumb)])
            }))
            .child(group_box(
                locale::text("gallery.layout.notifications"),
                view()
                    .gap_2()
                    .child(switch_tr(
                        "gallery.layout.email_digests",
                        "Email digests",
                        signal(true),
                    ))
                    .child(switch_tr(
                        "gallery.layout.compact_rows",
                        "Compact rows",
                        compact,
                    )),
            ))
            .child(labelled_separator(locale::text("gallery.layout.or")))
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .gap_3()
                    .h(px(24.0))
                    .child(text::body(locale::text("gallery.layout.edit")))
                    .child(view().w(px(1.0)).self_stretch().bg(move || theme().border))
                    .child(text::body(locale::text("gallery.layout.share")))
                    .child(view().w(px(1.0)).self_stretch().bg(move || theme().border))
                    .child(text::body(locale::text("gallery.layout.archive"))),
            )
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap(move || if compact.get() { px(8.0) } else { px(16.0) })
                    .test_id("layout-grid")
                    .child(stat_card(locale::text("gallery.layout.revenue"), "$48.2k"))
                    .child(stat_card(locale::text("gallery.layout.users"), "2,340"))
                    .child(stat_card(locale::text("gallery.layout.churn"), "1.8 %"))
                    .child(stat_card("NPS", "62")),
            )
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_4()
                    .child(
                        layout::card()
                            .flex_1()
                            .min_w(px(220.0))
                            .child(text::section_title(locale::text("gallery.layout.inbox")))
                            .child(text::muted(locale::text("gallery.layout.inbox_note"))),
                    )
                    .child(
                        layout::card()
                            .flex_grow(2.0)
                            .min_w(px(260.0))
                            .child(text::section_title(locale::text("gallery.layout.message")))
                            .child(text::muted(locale::text("gallery.layout.message_note"))),
                    ),
            ),
    )
}
