//! Empty states in several frames: with actions and a link, outlined,
//! on a muted ground, around an avatar, and a search with no results.
//! Each says what is missing and offers the one step that fills it.

use crate::store::locale::text as tr;

use super::basics::filled;
use super::*;

/// The frame of an empty state.
#[derive(Clone, Copy)]
enum Frame {
    Plain,
    Outline,
    Background,
}

/// An empty state: `title` and `body` are string keys.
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
        .child(text::section_title(tr(title)))
        .child(text::muted(tr(body)))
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

/// A small button labelled by the string under `label`.
fn action(
    label: &'static str,
    variant: button::ButtonVariant,
    on_press: impl Fn() + 'static,
) -> AnyElement {
    button::button_with(
        tr(label),
        variant,
        button::ButtonSize::Small,
        false,
        None,
        on_press,
    )
    .into_element()
}

pub(super) fn empty_states_section() -> impl IntoElement {
    // The keys of the projects' names.
    let projects = signal(Vec::<&'static str>::new());
    let uploads = signal(0_u32);
    let refreshed = signal(0_u32);
    let messaged = signal(false);
    let query = signal("roadmap".to_owned());
    let pages = ["Design system", "Website", "Mobile app"];
    layout::section(
        tr("gallery.empty_states.title"),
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
                            "gallery.empty_states.no_projects",
                            "gallery.empty_states.no_projects_body",
                            vec![
                                action(
                                    "gallery.empty_states.create_project",
                                    button::ButtonVariant::Primary,
                                    move || {
                                        projects.update(|p| {
                                            p.push("gallery.empty_states.untitled_project")
                                        })
                                    },
                                ),
                                action(
                                    "gallery.empty_states.import_sample",
                                    button::ButtonVariant::Outline,
                                    move || {
                                        projects.update(|p| {
                                            p.push("gallery.empty_states.starter_project")
                                        })
                                    },
                                ),
                                link::link_out(
                                    "https://nsh.dev",
                                    tr("gallery.empty_states.learn_more"),
                                )
                                .into_element(),
                            ],
                        )
                    },
                )
                .otherwise(move || {
                    view()
                        .gap_2()
                        .child(text::body(move || {
                            projects
                                .get()
                                .into_iter()
                                .map(|key| tr(key)())
                                .collect::<Vec<_>>()
                                .join(", ")
                        }))
                        .child(button::button_with(
                            tr("gallery.empty_states.reset"),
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
                "gallery.empty_states.cloud_empty",
                "gallery.empty_states.cloud_empty_body",
                vec![action(
                    "gallery.empty_states.upload",
                    button::ButtonVariant::Outline,
                    move || uploads.update(|n| *n += 1),
                )],
            ))
            .child(text::muted(move || {
                filled(
                    "gallery.empty_states.uploads",
                    &[("count", uploads.get().to_string())],
                )
            }))
            .child(empty(
                Frame::Background,
                glyph("🔔"),
                "gallery.empty_states.no_notifications",
                "gallery.empty_states.no_notifications_body",
                vec![action(
                    "gallery.empty_states.refresh",
                    button::ButtonVariant::Outline,
                    move || refreshed.update(|n| *n += 1),
                )],
            ))
            .child(text::muted(move || {
                filled(
                    "gallery.empty_states.refreshed",
                    &[("count", refreshed.get().to_string())],
                )
            }))
            .child(empty(
                Frame::Plain,
                avatar::avatar_image(|| None, "Alex Morgan", 44.0).into_element(),
                "gallery.empty_states.offline",
                "gallery.empty_states.offline_body",
                vec![action(
                    "gallery.empty_states.message",
                    button::ButtonVariant::Primary,
                    move || messaged.set(true),
                )],
            ))
            .child(when(messaged, || {
                text::muted(tr("gallery.empty_states.draft_opened"))
            }))
            .child(
                field::text_field(query, tr("gallery.empty_states.search")())
                    .placeholder(tr("gallery.empty_states.search"))
                    .test_id("empty-search"),
            )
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
                        "gallery.empty_states.no_match",
                        "gallery.empty_states.no_match_body",
                        vec![action(
                            "gallery.empty_states.clear_search",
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
