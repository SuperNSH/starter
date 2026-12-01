//! The music page's layout: the library and the side panels scroll; the
//! now-playing bar stays under them.

mod bar;
mod library;
mod parts;
mod playlist;
mod queue;

use nsh_base::theme;
use nsh_core::prelude::*;

use super::state::Music;
use crate::ui;

/// The page: a component, so the engine's clock is owned by it and stops
/// when the page leaves.
#[component]
fn MusicScreen() -> impl IntoElement {
    let music = Music::new();
    view()
        .flex_1()
        .bg(move || theme().background)
        .child(
            scroll().flex_1().bounces(ui::layout::page_bounces()).child(
                view()
                    .w_full()
                    .flex_col()
                    .gap_6()
                    .p_4()
                    .pt(px(ui::layout::page_top()))
                    .text_color(move || theme().foreground)
                    .child(ui::text::page_intro(
                        "Music",
                        "Albums with generated covers, a reorderable playlist, an Up next queue and a player that keeps going.",
                    ))
                    .child(
                        view()
                            .flex_row()
                            .flex_wrap()
                            .gap_6()
                            .child(
                                view()
                                    .flex_grow(2.0)
                                    .basis(px(460.0))
                                    .min_w(px(0.0))
                                    .child(library::library_pane(music)),
                            )
                            .child(
                                view()
                                    .flex_grow(1.0)
                                    .basis(px(300.0))
                                    .min_w(px(0.0))
                                    .flex_col()
                                    .gap_6()
                                    .child(playlist::playlist_panel(music))
                                    .child(queue::queue_panel(music)),
                            ),
                    ),
            ),
        )
        .child(bar::now_playing_bar(music))
}

/// The page.
pub fn music_page() -> impl IntoElement {
    music_screen()
}
