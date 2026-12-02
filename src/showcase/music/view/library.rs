//! The library pane: the album grid, and an album's tracks in its place.

use nsh_base::{button, theme};
use nsh_core::{Bounds, Points, prelude::*};

use super::parts::{PLAY_NEXT, PLAYLIST_ADD, QUEUE_ADD, glyph_button};
use crate::showcase::music::covers::{cover, small_cover};
use crate::showcase::music::model::{AlbumId, TrackId, format_time, library, total_minutes};
use crate::showcase::music::state::Music;
use crate::store::locale;
use crate::ui;
use rust_i18n::t;

/// The narrowest a grid tile may be, and the gap between tiles.
const TILE_MIN: f32 = 150.0;
const GAP: f32 = 16.0;

/// Columns and tile width for a grid `width` points wide: as many columns
/// of at least [`TILE_MIN`] as fit, two at the least.
pub fn grid_columns(width: f32) -> (usize, f32) {
    let columns = (((width + GAP) / (TILE_MIN + GAP)).floor() as usize).max(2);
    let tile = ((width - GAP * (columns - 1) as f32) / columns as f32).max(0.0);
    (columns, tile)
}

pub fn library_pane(music: Music) -> impl IntoElement {
    view().child(
        when(
            move || music.open_album.get().is_none(),
            move || grid(music),
        )
        .otherwise(move || album_detail(music, music.open_album.get_untracked().unwrap_or(1))),
    )
}

fn grid(music: Music) -> impl IntoElement {
    let width = signal(0.0_f32);
    let tile = computed(move || grid_columns(width.get()).1);
    view()
        .flex_col()
        .gap_3()
        .child(ui::text::section_title(locale::text("music.albums")))
        .child(
            view()
                .test_id("music-grid")
                .flex_row()
                .flex_wrap()
                .gap(px(GAP))
                .on_layout(move |frame: &Bounds<Points>| width.set(frame.size.width.0))
                .children(
                    library()
                        .albums
                        .iter()
                        .map(move |a| album_tile(music, a.id, tile)),
                ),
        )
}

fn album_tile(music: Music, id: AlbumId, tile: Memo<f32>) -> impl IntoElement {
    let album = library().album(id).expect("a catalog album");
    let name = format!("{} by {}", album.title, album.artist);
    button()
        .on_press(move |_: &()| music.open_album.set(Some(id)))
        .accessibility_label(name.clone())
        .w(move || px(tile.get()))
        .flex_col()
        .gap_2()
        .p_1()
        .rounded(move || theme().radius)
        .hover(|s| s.bg(move || theme().accent))
        .active(|s| s.opacity(0.8))
        .focus(|s| {
            s.outline(px(2.0))
                .outline_offset(px(2.0))
                .outline_color(move || theme().ring)
        })
        .child(cover(id, format!("Cover of {}", album.title)))
        .child(
            view()
                .gap_0p5()
                .child(
                    text(album.title)
                        .text_sm()
                        .font_weight(FontWeight::MEDIUM)
                        .number_of_lines(1)
                        .text_color(move || theme().foreground),
                )
                .child(
                    text(format!("{} · {}", album.artist, album.year))
                        .text_xs()
                        .number_of_lines(1)
                        .text_color(move || theme().muted_foreground),
                ),
        )
}

fn album_detail(music: Music, id: AlbumId) -> impl IntoElement {
    let album = library().album(id).expect("a catalog album");
    let meta = move || {
        locale::app_locale();
        t!(
            "music.album_meta",
            artist = album.artist,
            year = album.year,
            genre = album.genre,
            n = album.tracks.len(),
            total = total_minutes(&album.tracks)
        )
        .to_string()
    };
    view()
        .flex_col()
        .gap_4()
        .child(view().self_start().child(ui::button::button_with(
            locale::text("music.all_albums"),
            ui::button::ButtonVariant::Ghost,
            ui::button::ButtonSize::Small,
            false,
            None,
            move || music.open_album.set(None),
        )))
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .gap_4()
                .items_end()
                .child(
                    view()
                        .w(px(160.0))
                        .child(cover(id, format!("Cover of {}", album.title))),
                )
                .child(
                    view()
                        .flex_1()
                        .min_w(px(200.0))
                        .gap_2()
                        .child(ui::text::title(album.title))
                        .child(ui::text::muted(meta))
                        .child(
                            view()
                                .flex_row()
                                .gap_2()
                                .child(ui::button::button(
                                    locale::text("music.play_album"),
                                    move || {
                                        music.act(|p| p.set_shuffle(false));
                                        music.play_album(id, 0);
                                    },
                                ))
                                .child(ui::button::button_with(
                                    locale::text("music.shuffle"),
                                    ui::button::ButtonVariant::Secondary,
                                    ui::button::ButtonSize::Medium,
                                    false,
                                    Some("Shuffle album"),
                                    move || {
                                        music.play_album(id, 0);
                                        music.act(|p| p.set_shuffle(true));
                                    },
                                )),
                        ),
                ),
        )
        .child(
            view().test_id("music-tracks").flex_col().children(
                album
                    .tracks
                    .iter()
                    .enumerate()
                    .map(move |(i, &t)| track_row(music, id, i, t)),
            ),
        )
}

fn track_row(music: Music, album: AlbumId, index: usize, id: TrackId) -> impl IntoElement {
    let track = library().track(id).expect("a catalog track");
    let title = track.title.clone();
    let is_current = move || music.current() == Some(id);
    let action = move |verb: &str| format!("{verb} {title}");
    view()
        .flex_row()
        .items_center()
        .gap_1()
        .border_b_1()
        .border_color(move || theme().border)
        .child(
            button()
                .on_press(move |_: &()| music.play_album(album, index))
                .accessibility_label(action("Play"))
                .flex_1()
                .min_w(px(0.0))
                .flex_row()
                .items_center()
                .gap_3()
                .px_2()
                .min_h(px(44.0))
                .rounded(px(6.0))
                .hover(|s| s.bg(move || theme().accent))
                .active(|s| s.opacity(0.8))
                .child(
                    text(track.number.to_string())
                        .w(px(20.0))
                        .text_sm()
                        .tabular_nums()
                        .text_color(move || theme().muted_foreground),
                )
                .child(
                    text(track.title.clone())
                        .flex_1()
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
                    text(format_time(track.duration_ms))
                        .text_xs()
                        .tabular_nums()
                        .text_color(move || theme().muted_foreground),
                ),
        )
        .child(glyph_button(
            || PLAY_NEXT,
            action("Play next"),
            || false,
            move || music.act(|p| p.play_next(id)),
        ))
        .child(glyph_button(
            || QUEUE_ADD,
            action("Add to queue"),
            || false,
            move || music.act(|p| p.add_to_queue(id)),
        ))
        .child(glyph_button(
            || PLAYLIST_ADD,
            action("Add to playlist"),
            || false,
            move || music.add_to_playlist(id),
        ))
}

/// The cover of whatever plays now, for the bar.
pub fn now_cover(music: Music) -> impl IntoElement {
    small_cover(
        move || music.current().map_or(0, |t| library().album_of(t)),
        44.0,
    )
}

#[cfg(test)]
mod tests {
    use super::grid_columns;

    #[test]
    fn the_grid_fits_columns_to_the_width() {
        assert_eq!(grid_columns(0.0).0, 2);
        assert_eq!(grid_columns(358.0).0, 2);
        assert_eq!(grid_columns(700.0).0, 4);
        let (columns, tile) = grid_columns(700.0);
        let gaps = super::GAP * (columns - 1) as f32;
        assert!((tile * columns as f32 + gaps - 700.0).abs() < 0.01);
    }
}
