//! The gallery's media parts: avatars at every size with presence, an
//! avatar group, an image grid in fixed aspect ratios with a selection,
//! and attachment chips.

use super::*;

const PHOTO: ImageAsset = asset!("canvas/photo.png");

/// The grid's tiles: a name (what screen readers hear), its text's key and
/// the width-to-height ratio it keeps.
const TILES: [(&str, &str, f32); 6] = [
    ("Square", "gallery.media.tile.square", 1.0),
    ("Classic 4:3", "gallery.media.tile.classic", 4.0 / 3.0),
    ("Wide 16:9", "gallery.media.tile.wide", 16.0 / 9.0),
    ("Portrait 3:4", "gallery.media.tile.portrait", 3.0 / 4.0),
    ("Panorama 21:9", "gallery.media.tile.panorama", 21.0 / 9.0),
    ("Photo 3:2", "gallery.media.tile.photo", 1.5),
];

/// The attachments: file name, size, kind.
const FILES: [(&str, &str, &str); 3] = [
    ("roadmap.pdf", "2.4 MB", "PDF"),
    ("hero.png", "860 KB", "PNG"),
    ("notes.md", "4 KB", "MD"),
];

/// Presence, as a dot on an avatar's corner.
#[derive(Clone, Copy, PartialEq)]
enum Presence {
    Online,
    Away,
    Offline,
}

fn presence_dot(presence: Presence) -> AdaptiveColor {
    match presence {
        Presence::Online => crate::ui::tokens::success(),
        Presence::Away => crate::ui::tokens::warning(),
        Presence::Offline => theme().muted_foreground,
    }
}

fn avatar_with_presence(name: &'static str, size: f32, presence: Presence) -> impl IntoElement {
    let dot = (size / 4.0).max(8.0);
    view()
        .size(px(size))
        .child(avatar::avatar_image(|| None, name, size))
        .child(
            view()
                .absolute()
                .right_0()
                .bottom_0()
                .size(px(dot))
                .rounded_full()
                .border_2()
                .border_color(move || theme().background)
                .bg(move || presence_dot(presence)),
        )
}

fn tile(at: usize, selected: Signal<usize>) -> impl IntoElement {
    let (name, key, ratio) = TILES[at];
    nsh_base::button()
        .on_press(move || selected.set(at))
        .selected(move || selected.get() == at)
        .accessibility_label(name)
        .flex_1()
        .min_w(px(150.0))
        .gap_1()
        .p_1()
        .rounded_lg()
        .border_2()
        .border_color(move || theme().background)
        .selected_style(|s| s.border_color(move || theme().primary))
        .active(|s| s.opacity(0.85))
        .child(
            image(PHOTO)
                .w_full()
                .aspect_ratio(ratio)
                .object_fit(ResizeMode::Cover)
                .rounded_md()
                .bg(move || theme().muted)
                .label(name),
        )
        .child(text::muted(locale::text(key)))
}

fn attachment(at: usize, removed: Signal<Vec<usize>>) -> impl IntoElement {
    let (name, size, kind) = FILES[at];
    let remove_name: &'static str =
        ["Remove roadmap.pdf", "Remove hero.png", "Remove notes.md"][at];
    when(
        move || !removed.with(|r| r.contains(&at)),
        move || {
            view()
                .flex_row()
                .items_center()
                .gap_2()
                .pl_2()
                .pr_1()
                .py_1()
                .rounded(move || theme().radius)
                .border_1()
                .border_color(move || theme().border)
                .bg(move || theme().card)
                .child(layout::badge(kind, layout::BadgeTone::Neutral))
                .child(text::body(name))
                .child(text::muted(size))
                .child(button::icon_button("×", remove_name, move || {
                    removed.update(|r| r.push(at))
                }))
        },
    )
}

pub(super) fn media_section() -> impl IntoElement {
    let selected = signal(0_usize);
    let removed = signal(Vec::<usize>::new());
    let people = [
        "Ada Lovelace",
        "Grace Hopper",
        "Alan Turing",
        "Edsger Dijkstra",
        "Barbara Liskov",
        "Ken Thompson",
    ];
    layout::section(
        heading("Media"),
        view()
            .flex_col()
            .gap_4()
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_end()
                    .gap_4()
                    .child(avatar_with_presence("Ada Lovelace", 24.0, Presence::Online))
                    .child(avatar_with_presence("Grace Hopper", 32.0, Presence::Away))
                    .child(avatar_with_presence("Alan Turing", 40.0, Presence::Offline))
                    .child(avatar_with_presence(
                        "Edsger Dijkstra",
                        56.0,
                        Presence::Online,
                    ))
                    .child(avatar::avatar_group_of(
                        people.map(|name| avatar::avatar_image(|| None, name, 32.0)),
                        4,
                    )),
            )
            .child(text::muted(locale::text("gallery.media.presence_note")))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .children((0..TILES.len()).map(move |at| tile(at, selected))),
            )
            .child(text::muted(move || {
                let (_, key, ratio) = TILES[selected.get()];
                let args = [
                    ("name", tf(key, &[])),
                    ("at", (selected.get() + 1).to_string()),
                    ("total", TILES.len().to_string()),
                    ("ratio", format!("{ratio:.2}")),
                ];
                tf("gallery.media.showing", &args)
            }))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .children((0..FILES.len()).map(move |at| attachment(at, removed))),
            )
            .child(text::muted(move || {
                let left = FILES.len() - removed.with(Vec::len);
                tf("gallery.media.attachments", &[("n", left.to_string())])
            })),
    )
}
