//! Up next: the queue the user built (played first, removable), then
//! what the album or playlist plays after it.

use nsh_base::theme;
use nsh_core::prelude::*;

use super::parts::{CLOSE, context_label, empty_line, glyph_button, panel, status};
use crate::showcase::music::covers::small_cover;
use crate::showcase::music::model::{TrackId, library};
use crate::showcase::music::player::{Player, Queued};
use crate::showcase::music::state::Music;
use crate::store::locale;
use crate::ui;
use rust_i18n::t;

/// How many of the context's next tracks the panel lists.
const UPCOMING: usize = 5;

pub fn queue_panel(music: Music) -> impl IntoElement {
    let queue = computed(move || music.player.with(|p| p.queue.clone()));
    let upcoming = computed(move || music.player.with(|p| p.upcoming(UPCOMING)));
    let context = computed(move || music.player.with(|p| p.context_name.clone()));
    let has_queue = move || queue.with(|q| !q.is_empty());
    panel(
        locale::text("music.up_next"),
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
                    .child(status("music-queue-summary", move || {
                        locale::app_locale();
                        match queue.with(Vec::len) {
                            0 => t!("music.queue_empty").to_string(),
                            n => t!("music.queued", n = n).to_string(),
                        }
                    }))
                    .child(ui::button::button_with(
                        locale::text("music.clear"),
                        ui::button::ButtonVariant::Ghost,
                        ui::button::ButtonSize::Small,
                        move || !has_queue(),
                        Some("Clear queue"),
                        move || music.act(Player::clear_queue),
                    )),
            )
            .child(when(
                move || !has_queue(),
                || empty_line(locale::text("music.queue_hint")),
            ))
            .child(view().test_id("music-queue").flex_col().child(each(
                queue,
                |q: &Queued| q.id,
                move |q: ReadSignal<Queued>, _: ReadSignal<usize>| {
                    queued_row(music, q.get_untracked())
                },
            )))
            .child(when(
                move || upcoming.with(|u| !u.is_empty()),
                move || {
                    view()
                        .flex_col()
                        .gap_1()
                        .child(view().px_2().pt_2().child(ui::text::label(move || {
                            locale::app_locale();
                            t!("music.next_from", from = context_label(&context.get())).to_string()
                        })))
                        .child(view().test_id("music-upcoming").flex_col().child(dynamic(
                            move || {
                                upcoming
                                    .get()
                                    .into_iter()
                                    .map(|t| track_line(t).into_element())
                                    .collect::<Vec<_>>()
                            },
                        )))
                },
            )),
    )
}

fn queued_row(music: Music, q: Queued) -> impl IntoElement {
    let title = library().title(q.track);
    view()
        .flex_row()
        .items_center()
        .gap_1()
        .child(view().flex_1().min_w(px(0.0)).child(track_line(q.track)))
        .child(glyph_button(
            || CLOSE,
            format!("Remove {title} from queue"),
            || false,
            move || music.act(|p| p.remove_queued(q.id)),
        ))
}

/// A track's cover, title and artist on one compact line.
fn track_line(track: TrackId) -> impl IntoElement {
    let album = library().album_of(track);
    view()
        .flex_row()
        .items_center()
        .gap_2()
        .px_2()
        .py_1()
        .child(small_cover(move || album, 28.0))
        .child(
            text(library().title(track))
                .flex_1()
                .text_sm()
                .number_of_lines(1)
                .text_color(move || theme().foreground),
        )
        .child(
            text(library().artist(track))
                .text_xs()
                .number_of_lines(1)
                .text_color(move || theme().muted_foreground),
        )
}
