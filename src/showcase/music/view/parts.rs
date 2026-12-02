//! Small pieces the music views share: Lucide glyphs, a glyph button
//! whose tint follows a state, and the page's panel.

use nsh_base::{button, theme};
use nsh_core::{element::ImageSrc, prelude::*};

use crate::store::locale;
use crate::ui::{self, icons::lucide};

pub const PLAY: &str = lucide!(r#"<polygon points="6 3 20 12 6 21 6 3" fill="currentColor"/>"#);
pub const PAUSE: &str = lucide!(
    r#"<rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor"/><rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor"/>"#
);
pub const PREV: &str =
    lucide!(r#"<polygon points="19 20 9 12 19 4 19 20"/><line x1="5" x2="5" y1="19" y2="5"/>"#);
pub const NEXT: &str =
    lucide!(r#"<polygon points="5 4 15 12 5 20 5 4"/><line x1="19" x2="19" y1="5" y2="19"/>"#);
pub const SHUFFLE: &str = lucide!(
    r#"<path d="m18 14 4 4-4 4"/><path d="m18 2 4 4-4 4"/><path d="M2 18h1.973a4 4 0 0 0 3.3-1.7l5.454-7.6a4 4 0 0 1 3.3-1.7H22"/><path d="M2 6h1.972a4 4 0 0 1 3.6 2.2"/><path d="M22 18h-6.041a4 4 0 0 1-3.3-1.8l-.359-.45"/>"#
);
pub const REPEAT: &str = lucide!(
    r#"<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/>"#
);
pub const REPEAT_ONE: &str = lucide!(
    r#"<path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/><path d="M11 10h1v4"/>"#
);
pub const HEART: &str = lucide!(
    r#"<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>"#
);
pub const HEART_FILLED: &str = lucide!(
    r#"<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" fill="currentColor"/>"#
);
pub const VOLUME: &str = lucide!(
    r#"<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><path d="M16 9a5 5 0 0 1 0 6"/><path d="M19.364 18.364a9 9 0 0 0 0-12.728"/>"#
);
pub const MUTED: &str = lucide!(
    r#"<path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z"/><line x1="22" x2="16" y1="9" y2="15"/><line x1="16" x2="22" y1="9" y2="15"/>"#
);
pub const GRIP: &str = lucide!(
    r#"<circle cx="9" cy="12" r="1"/><circle cx="9" cy="5" r="1"/><circle cx="9" cy="19" r="1"/><circle cx="15" cy="12" r="1"/><circle cx="15" cy="5" r="1"/><circle cx="15" cy="19" r="1"/>"#
);
pub const CLOSE: &str = lucide!(r#"<path d="M18 6 6 18"/><path d="m6 6 12 12"/>"#);
pub const UP: &str = lucide!(r#"<path d="m18 15-6-6-6 6"/>"#);
pub const DOWN: &str = lucide!(r#"<path d="m6 9 6 6 6-6"/>"#);
pub const QUEUE_ADD: &str = lucide!(
    r#"<path d="M16 12H3"/><path d="M16 6H3"/><path d="M10 18H3"/><path d="M21 6v10a2 2 0 0 1-2 2h-5"/><path d="m16 16-2 2 2 2"/>"#
);
pub const PLAY_NEXT: &str = lucide!(
    r#"<path d="M21 12H11"/><path d="M21 18H11"/><path d="M21 6H11"/><path d="m3 4 4 4-4 4"/>"#
);
pub const PLAYLIST_ADD: &str = lucide!(
    r#"<path d="M11 12H3"/><path d="M16 6H3"/><path d="M16 18H3"/><path d="M18 9v6"/><path d="M21 12h-6"/>"#
);

/// A glyph button: `glyph` and `active` are read in bindings, so a toggle
/// swaps its icon and tint; `name` is what screen readers and tests use.
pub fn glyph_button(
    glyph: impl Fn() -> &'static str + 'static,
    name: impl IntoReactive<SharedString>,
    active: impl Fn() -> bool + 'static,
    on_press: impl Fn() + 'static,
) -> impl IntoElement {
    let side = move || if is_desktop() { px(32.0) } else { px(40.0) };
    let name = name.into_reactive();
    button()
        .on_press(move |_: &()| on_press())
        .accessibility_label(move || Some(name.get()))
        .min_w(side)
        .min_h(side)
        .flex_row()
        .items_center()
        .justify_center()
        .rounded(px(6.0))
        .transition_colors()
        .hover(|s| s.bg(move || theme().accent))
        .active(|s| s.opacity(0.7))
        .focus(|s| {
            s.outline(px(2.0))
                .outline_offset(px(2.0))
                .outline_color(move || theme().ring)
        })
        .disabled_style(|s| s.opacity(0.5))
        .child(dynamic(move || svg(ImageSrc::svg_markup(glyph())).size(px(16.0))).into_element())
        .text_color(move || {
            if active() {
                theme().primary
            } else {
                theme().muted_foreground
            }
        })
}

/// The round play/pause button: the one filled action of the bar.
pub fn play_button(
    playing: impl Fn() -> bool + Copy + 'static,
    on_press: impl Fn() + 'static,
) -> impl IntoElement {
    button()
        .on_press(move |_: &()| on_press())
        .accessibility_label(move || {
            Some(SharedString::from(if playing() { "Pause" } else { "Play" }))
        })
        .size(px(40.0))
        .flex_shrink_0()
        .rounded_full()
        .items_center()
        .justify_center()
        .bg(move || theme().primary)
        .text_color(move || theme().primary_foreground)
        .hover(|s| s.bg(move || theme().primary.opacity(0.88)))
        .active(|s| s.opacity(0.8))
        .focus(|s| {
            s.outline(px(2.0))
                .outline_offset(px(2.0))
                .outline_color(move || theme().ring)
        })
        .child(dynamic(move || {
            svg(ImageSrc::svg_markup(if playing() { PAUSE } else { PLAY })).size(px(16.0))
        }))
}

/// A titled panel of the page: the ui section header over a card.
pub fn panel(title: impl IntoReactive<SharedString>, body: impl IntoElement) -> impl IntoElement {
    ui::layout::section(
        title,
        view()
            .flex_col()
            .gap_1()
            .p(px(8.0))
            .rounded(move || theme().radius)
            .border_1()
            .border_color(move || theme().border)
            .bg(move || theme().card)
            .child(body),
    )
}

/// A quiet line bound to its state, with a test id on a wrapper (the ui
/// text is opaque to `test_id`).
/// What is playing from, as shown: the playlist's name translates, an
/// album's title does not.
pub fn context_label(name: &str) -> String {
    if name == "Playlist" {
        locale::text("music.playlist")()
    } else {
        name.to_owned()
    }
}

pub fn status(id: &'static str, content: impl IntoReactive<SharedString>) -> impl IntoElement {
    view().test_id(id).child(ui::text::muted(content))
}

/// A line for an empty list.
pub fn empty_line(content: impl IntoReactive<SharedString>) -> impl IntoElement {
    view().px_2().py_3().child(ui::text::muted(content))
}
