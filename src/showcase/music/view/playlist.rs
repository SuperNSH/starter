//! The playlist: rows dragged by their grip to a new place (the pan is
//! native; the drop lands in the data), moved by buttons for keyboard
//! and screen-reader users, and removed.

use nsh_base::{button, theme};
use nsh_core::{element::LayoutAnimation, prelude::*};

use super::parts::{CLOSE, DOWN, GRIP, UP, empty_line, glyph_button, panel, status};
use crate::showcase::music::covers::small_cover;
use crate::showcase::music::model::{format_time, library, total_minutes};
use crate::showcase::music::state::{Entry, Music};
use crate::store::locale;
use crate::ui;
use rust_i18n::t;

/// A row's height plus the gap under it: drops are counted in these.
const ROW: f32 = 56.0;

pub fn playlist_panel(music: Music) -> impl IntoElement {
    let summary = move || {
        music.playlist.with(|l| {
            let tracks: Vec<_> = l.iter().map(|e| e.track).collect();
            locale::app_locale();
            t!(
                "music.tracks_total",
                n = tracks.len(),
                total = total_minutes(&tracks)
            )
            .to_string()
        })
    };
    let empty = move || music.playlist.with(Vec::is_empty);
    panel(
        locale::text("music.playlist"),
        view()
            .flex_col()
            .gap_2()
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .justify_between()
                    .px_2()
                    .pt_1()
                    .child(status("music-playlist-summary", summary))
                    .child(ui::button::button_with(
                        locale::text("music.play_all"),
                        ui::button::ButtonVariant::Secondary,
                        ui::button::ButtonSize::Small,
                        empty,
                        Some("Play playlist"),
                        move || music.play_playlist(0),
                    )),
            )
            .child(when(empty, || {
                empty_line(locale::text("music.playlist_empty"))
            }))
            .child(
                view()
                    .test_id("music-playlist")
                    .flex_col()
                    .gap_1()
                    .child(each(
                        music.playlist,
                        |e: &Entry| e.id,
                        move |entry: ReadSignal<Entry>, index: ReadSignal<usize>| {
                            playlist_row(music, entry.get_untracked(), index)
                        },
                    )),
            ),
    )
}

fn playlist_row(music: Music, entry: Entry, index: ReadSignal<usize>) -> impl IntoElement {
    let track = library().track(entry.track).expect("a catalog track");
    let title = track.title.clone();
    let named = move |what: &str| format!("{what} {title}");
    let y = animated_value(0.0);
    let dragging = signal(false);
    let is_current = move || music.current() == Some(entry.track);
    let count = move || music.playlist.with(Vec::len);
    view()
        .flex_row()
        .items_center()
        .gap_1()
        .h(px(ROW - 4.0))
        .px_1()
        .rounded(px(6.0))
        .bg(move || theme().card)
        .style_when(dragging, |s| {
            s.bg(move || theme().accent)
                .border_1()
                .border_color(move || theme().primary)
                .shadow_md()
        })
        .bind_translate_y(&y)
        .child(
            view()
                .test_id(&format!("music-grip-{}", entry.id))
                .label(named("Reorder"))
                .size(px(32.0))
                .items_center()
                .justify_center()
                .cursor(Cursor::Grab)
                .pan_values(None, Some(&y))
                .on_pan_start(move |_: &PanEvent| dragging.set(true))
                .on_pan_end(move |e: &PanEvent| {
                    dragging.set(false);
                    // A drag the system cancelled moves nothing.
                    let steps = (e.translation.y.0 / ROW).round() as i32;
                    if steps != 0 && !e.cancelled {
                        animate_layout(LayoutAnimation::SPRING);
                        music.move_entry(entry.id, steps);
                    }
                    y.spring(0.0, Spring::default());
                })
                .child(
                    svg(nsh_core::element::ImageSrc::svg_markup(GRIP))
                        .size(px(16.0))
                        .text_color(move || theme().muted_foreground),
                ),
        )
        .child(
            button()
                .on_press(move |_: &()| music.play_playlist(index.get_untracked()))
                .accessibility_label(named("Play"))
                .flex_1()
                .min_w(px(0.0))
                .flex_row()
                .items_center()
                .gap_2()
                .py_1()
                .rounded(px(6.0))
                .hover(|s| s.bg(move || theme().accent))
                .child(small_cover(move || track.album, 36.0))
                .child(
                    view()
                        .flex_1()
                        .min_w(px(0.0))
                        .child(
                            text(track.title.clone())
                                .text_sm()
                                .number_of_lines(1)
                                .text_color(move || {
                                    if is_current() {
                                        theme().primary
                                    } else {
                                        theme().foreground
                                    }
                                }),
                        )
                        .child(
                            text(format!(
                                "{} · {}",
                                library().artist(entry.track),
                                format_time(track.duration_ms)
                            ))
                            .text_xs()
                            .number_of_lines(1)
                            .text_color(move || theme().muted_foreground),
                        ),
                ),
        )
        .child(
            view()
                .style_when(move || index.get() == 0, |s| s.opacity(0.35))
                .child(glyph_button(
                    || UP,
                    named("Move up"),
                    || false,
                    move || music.move_entry(entry.id, -1),
                )),
        )
        .child(
            view()
                .style_when(move || index.get() + 1 == count(), |s| s.opacity(0.35))
                .child(glyph_button(
                    || DOWN,
                    named("Move down"),
                    || false,
                    move || music.move_entry(entry.id, 1),
                )),
        )
        .child(glyph_button(
            || CLOSE,
            named("Remove"),
            || false,
            move || music.remove_from_playlist(entry.id),
        ))
}
