//! The gallery's layout parts: a breadcrumb, a group box, separators, a
//! responsive card grid and a split that stacks on narrow screens.

use super::*;

const CRUMBS: [&str; 4] = ["Home", "Projects", "NSH starter", "Settings"];

fn breadcrumb(depth: Signal<usize>) -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap_1()
        .label("Breadcrumb")
        .test_id("layout-breadcrumb")
        .children(CRUMBS.iter().enumerate().map(move |(at, name)| {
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
                        .child(text(*name).text_sm().text_color(move || {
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
fn group_box(title: &'static str, content: impl IntoElement) -> impl IntoElement {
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
fn labelled_separator(label: &'static str) -> impl IntoElement {
    view()
        .flex_row()
        .items_center()
        .gap_3()
        .child(view().flex_1().h(px(1.0)).bg(move || theme().border))
        .child(text::muted(label))
        .child(view().flex_1().h(px(1.0)).bg(move || theme().border))
}

fn stat_card(title: &'static str, value: &'static str) -> impl IntoElement {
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
        "Layout",
        view()
            .flex_col()
            .gap_4()
            .child(breadcrumb(depth))
            .child(text::muted(move || format!("At {}", CRUMBS[depth.get()])))
            .child(group_box(
                "Notifications",
                view()
                    .gap_2()
                    .child(controls::switch_row("Email digests", signal(true)))
                    .child(controls::switch_row("Compact rows", compact)),
            ))
            .child(labelled_separator("or"))
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .gap_3()
                    .h(px(24.0))
                    .child(text::body("Edit"))
                    .child(view().w(px(1.0)).self_stretch().bg(move || theme().border))
                    .child(text::body("Share"))
                    .child(view().w(px(1.0)).self_stretch().bg(move || theme().border))
                    .child(text::body("Archive")),
            )
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap(move || if compact.get() { px(8.0) } else { px(16.0) })
                    .test_id("layout-grid")
                    .child(stat_card("Revenue", "$48.2k"))
                    .child(stat_card("Users", "2,340"))
                    .child(stat_card("Churn", "1.8 %"))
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
                            .child(text::section_title("Inbox"))
                            .child(text::muted("The list pane: it keeps 220 pt at least.")),
                    )
                    .child(
                        layout::card()
                            .flex_grow(2.0)
                            .min_w(px(260.0))
                            .child(text::section_title("Message"))
                            .child(text::muted(
                                "The detail pane takes twice the room, and wraps under the list on a phone.",
                            )),
                    ),
            ),
    )
}
