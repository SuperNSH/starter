//! Empty states in several frames: with actions and a link, outlined,
//! on a muted ground, around an avatar, and a search with no results.
//! Each says what is missing and offers the one step that fills it.

use super::*;

/// The frame of an empty state.
#[derive(Clone, Copy)]
enum Frame {
    Plain,
    Outline,
    Background,
}

fn empty(
    frame: Frame,
    mark: AnyElement,
    title: &'static str,
    body: &'static str,
    actions: Vec<AnyElement>,
) -> impl IntoElement {
    let base = view()
        .w_full()
        .items_center()
        .gap_2()
        .py_6()
        .px_4()
        .rounded_lg();
    let base = match frame {
        Frame::Plain => base,
        Frame::Outline => base
            .border_1()
            .border_dashed()
            .border_color(move || theme().border),
        Frame::Background => base.bg(move || theme().muted),
    };
    base.child(mark)
        .child(text::section_title(title))
        .child(text::muted(body))
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .justify_center()
                .gap_2()
                .children(actions),
        )
}

fn glyph(symbol: &'static str) -> AnyElement {
    view()
        .size(px(44.0))
        .rounded_full()
        .items_center()
        .justify_center()
        .bg(move || theme().accent)
        .child(
            text(symbol)
                .text_lg()
                .text_color(move || theme().muted_foreground),
        )
        .into_element()
}

fn action(
    label: &'static str,
    variant: button::ButtonVariant,
    on_press: impl Fn() + 'static,
) -> AnyElement {
    button::button_with(
        label,
        variant,
        button::ButtonSize::Small,
        false,
        None,
        on_press,
    )
    .into_element()
}

pub(super) fn empty_states_section() -> impl IntoElement {
    let projects = signal(Vec::<&'static str>::new());
    let uploads = signal(0_u32);
    let refreshed = signal(0_u32);
    let messaged = signal(false);
    let query = signal("roadmap".to_owned());
    let pages = ["Design system", "Website", "Mobile app"];
    layout::section(
        "Empty states",
        view()
            .flex_col()
            .gap_3()
            .child(
                when(
                    move || projects.with(Vec::is_empty),
                    move || {
                        empty(
                            Frame::Plain,
                            glyph("▤"),
                            "No projects yet",
                            "Create a project, or start from a sample.",
                            vec![
                                action(
                                    "Create project",
                                    button::ButtonVariant::Primary,
                                    move || projects.update(|p| p.push("Untitled project")),
                                ),
                                action(
                                    "Import sample",
                                    button::ButtonVariant::Outline,
                                    move || projects.update(|p| p.push("Starter project")),
                                ),
                                link::link_out("https://nsh.dev", "Learn more").into_element(),
                            ],
                        )
                    },
                )
                .otherwise(move || {
                    view()
                        .gap_2()
                        .child(text::body(move || projects.get().join(", ")))
                        .child(button::button_with(
                            "Reset example",
                            button::ButtonVariant::Ghost,
                            button::ButtonSize::Small,
                            false,
                            None,
                            move || projects.set(Vec::new()),
                        ))
                }),
            )
            .child(empty(
                Frame::Outline,
                glyph("☁"),
                "Cloud storage is empty",
                "Upload files to reach them anywhere.",
                vec![action(
                    "Upload files…",
                    button::ButtonVariant::Outline,
                    move || uploads.update(|n| *n += 1),
                )],
            ))
            .child(text::muted(move || {
                format!("Uploads asked: {}", uploads.get())
            }))
            .child(empty(
                Frame::Background,
                glyph("🔔"),
                "No notifications",
                "You're all caught up. New ones appear here.",
                vec![action(
                    "Refresh",
                    button::ButtonVariant::Outline,
                    move || refreshed.update(|n| *n += 1),
                )],
            ))
            .child(text::muted(move || {
                format!("Refreshed {}×", refreshed.get())
            }))
            .child(empty(
                Frame::Plain,
                avatar::avatar_image(|| None, "Alex Morgan", 44.0).into_element(),
                "Alex is offline",
                "Leave a message for Alex to read when they're back.",
                vec![action(
                    "Message Alex",
                    button::ButtonVariant::Primary,
                    move || messaged.set(true),
                )],
            ))
            .child(when(messaged, || {
                text::muted("Message draft opened for Alex")
            }))
            .child(field::text_field(query, "Search pages…").test_id("empty-search"))
            .child(dynamic(move || {
                let hits: Vec<&str> = query.with(|q| {
                    let q = q.trim().to_lowercase();
                    pages
                        .into_iter()
                        .filter(|p| p.to_lowercase().contains(&q))
                        .collect()
                });
                if hits.is_empty() {
                    empty(
                        Frame::Outline,
                        glyph("⌕"),
                        "No pages match",
                        "Try another word, or clear the search.",
                        vec![action(
                            "Clear search",
                            button::ButtonVariant::Outline,
                            move || query.set(String::new()),
                        )],
                    )
                    .into_element()
                } else {
                    text::body(hits.join(" · ")).into_element()
                }
            })),
    )
}
