//! Icons and labels: a catalog of the bundled Lucide outlines at several
//! sizes and colors, an icon toggle, labels that highlight a search and a
//! value masked in place.

use nsh_core::element::ImageSrc;

use crate::store::locale::text as tr;
use crate::ui::icons::lucide;

use super::*;

const CATALOG: [(&str, &str); 12] = [
    (
        "search",
        lucide!(r#"<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>"#),
    ),
    ("heart", HEART),
    (
        "star",
        lucide!(
            r#"<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>"#
        ),
    ),
    (
        "bell",
        lucide!(
            r#"<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>"#
        ),
    ),
    ("check", lucide!(r#"<path d="M20 6 9 17l-5-5"/>"#)),
    (
        "x",
        lucide!(r#"<path d="M18 6 6 18"/><path d="m6 6 12 12"/>"#),
    ),
    (
        "plus",
        lucide!(r#"<path d="M5 12h14"/><path d="M12 5v14"/>"#),
    ),
    (
        "trash",
        lucide!(
            r#"<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>"#
        ),
    ),
    (
        "settings",
        lucide!(
            r#"<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>"#
        ),
    ),
    (
        "arrow-up",
        lucide!(r#"<path d="m5 12 7-7 7 7"/><path d="M12 19V5"/>"#),
    ),
    (
        "calendar",
        lucide!(
            r#"<rect width="18" height="18" x="3" y="4" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>"#
        ),
    ),
    (
        "mail",
        lucide!(
            r#"<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>"#
        ),
    ),
];

const HEART: &str = lucide!(
    r#"<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>"#
);

/// A color as a plain function, so a table can hold several.
type Tint = fn() -> AdaptiveColor;

fn icon(markup: &'static str, size: f32, color: fn() -> AdaptiveColor) -> impl IntoElement {
    svg(ImageSrc::svg_markup(markup))
        .size(px(size))
        .flex_shrink_0()
        .text_color(color)
}

/// `text` cut into runs, each marked whether it matches `query` (ignoring
/// case, by character so CJK text splits cleanly).
pub(super) fn highlight(text: &str, query: &str) -> Vec<(String, bool)> {
    let fold = |c: char| c.to_lowercase().next().unwrap_or(c);
    let hay: Vec<char> = text.chars().collect();
    let needle: Vec<char> = query.chars().map(fold).collect();
    let mut runs: Vec<(String, bool)> = Vec::new();
    let mut push = |s: String, hit: bool| match runs.last_mut() {
        Some((last, was)) if *was == hit => last.push_str(&s),
        _ if s.is_empty() => {}
        _ => runs.push((s, hit)),
    };
    let mut at = 0;
    while at < hay.len() {
        let hit = !needle.is_empty()
            && at + needle.len() <= hay.len()
            && hay[at..at + needle.len()]
                .iter()
                .zip(&needle)
                .all(|(h, n)| fold(*h) == *n);
        if hit {
            push(hay[at..at + needle.len()].iter().collect(), true);
            at += needle.len();
        } else {
            push(hay[at].to_string(), false);
            at += 1;
        }
    }
    runs
}

fn highlighted(label: &'static str, query: Signal<String>) -> impl IntoElement {
    dynamic(move || {
        query.with(|q| {
            text("")
                .text_sm()
                .text_color(move || theme().foreground)
                .children(highlight(label, q.trim()).into_iter().map(|(run, hit)| {
                    if hit {
                        text(run)
                            .bg(move || theme().primary.opacity(0.2))
                            .font_weight(FontWeight::SEMIBOLD)
                            .into_element()
                    } else {
                        text(run).into_element()
                    }
                }))
                .into_element()
        })
    })
}

pub(super) fn icons_labels_section() -> impl IntoElement {
    let liked = signal(false);
    let query = signal("doc".to_owned());
    let masked = signal(true);
    let colors: [(&str, Tint); 4] = [
        ("gallery.icons_labels.muted", || theme().muted_foreground),
        ("gallery.icons_labels.primary", || theme().primary),
        ("gallery.icons_labels.danger", || theme().destructive),
        ("gallery.icons_labels.success", crate::ui::tokens::success),
    ];
    layout::section(
        tr("gallery.icons_labels.title"),
        view()
            .flex_col()
            .gap_4()
            .child(text::label(tr("gallery.icons_labels.icons")))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_3()
                    .children(CATALOG.map(|(name, markup)| {
                        view()
                            .w(px(72.0))
                            .items_center()
                            .gap_1()
                            .child(icon(markup, 20.0, || theme().foreground))
                            .child(text::muted(name))
                    })),
            )
            .child(view().flex_row().items_end().gap_3().children(
                [12.0, 16.0, 20.0, 24.0, 32.0].map(|size| {
                    view()
                        .items_center()
                        .gap_1()
                        .child(icon(CATALOG[3].1, size, || theme().foreground))
                        .child(text::muted(format!("{size} pt")))
                }),
            ))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_3()
                    .children(colors.map(|(name, color)| {
                        view()
                            .flex_row()
                            .items_center()
                            .gap_1()
                            .child(icon(CATALOG[4].1, 16.0, color))
                            .child(text::muted(tr(name)))
                    })),
            )
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .gap_2()
                    .child(
                        button::icon_svg_button(HEART, "Like", move || {
                            liked.update(|on| *on = !*on)
                        })
                        .selected(move || liked.get())
                        .selected_style(|s| s.bg(move || theme().destructive.opacity(0.15))),
                    )
                    .child(text::muted(move || {
                        tr(if liked.get() {
                            "gallery.icons_labels.liked"
                        } else {
                            "gallery.icons_labels.not_liked"
                        })()
                    })),
            )
            .child(text::label(tr("gallery.icons_labels.highlighting")))
            .child(
                field::text_field(query, tr("gallery.icons_labels.search")())
                    .placeholder(tr("gallery.icons_labels.search"))
                    .test_id("label-search"),
            )
            .child(highlighted("Design system documentation", query))
            .child(highlighted("Document history · Shared docs", query))
            .child(highlighted("AAA中文BB", query))
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .gap_2()
                    .child(text::muted(tr("gallery.icons_labels.balance")))
                    .child(text::body(move || {
                        if masked.get() {
                            "••••••"
                        } else {
                            "$9,182.10"
                        }
                    }))
                    .child(button::button_with(
                        move || {
                            tr(if masked.get() {
                                "gallery.icons_labels.show"
                            } else {
                                "gallery.icons_labels.hide"
                            })()
                        },
                        button::ButtonVariant::Ghost,
                        button::ButtonSize::Small,
                        false,
                        Some("Show or hide the balance"),
                        move || masked.update(|m| *m = !*m),
                    )),
            ),
    )
}

#[cfg(test)]
mod tests {
    use super::highlight;

    fn hits(text: &str, query: &str) -> Vec<String> {
        highlight(text, query)
            .into_iter()
            .filter_map(|(run, hit)| hit.then_some(run))
            .collect()
    }

    #[test]
    fn every_match_is_marked_ignoring_case() {
        assert_eq!(
            hits("Document history · Shared docs", "DOC"),
            ["Doc", "doc"]
        );
        assert_eq!(hits("AAA中文BB", "中文"), ["中文"]);
        assert_eq!(hits("plain", ""), Vec::<String>::new());
        let runs = highlight("Design docs", "doc");
        assert_eq!(
            runs,
            [
                ("Design ".to_owned(), false),
                ("doc".to_owned(), true),
                ("s".to_owned(), false)
            ]
        );
    }
}
