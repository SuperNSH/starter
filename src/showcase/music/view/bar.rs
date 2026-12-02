//! The now-playing bar, pinned under the page's scroll: the track, the
//! transport, the seek slider with elapsed and remaining time, shuffle,
//! repeat, like and volume.

use nsh_base::{SliderValue, slider, theme};
use nsh_core::prelude::*;

use super::library::now_cover;
use super::parts::context_label;
use super::parts::{
    HEART, HEART_FILLED, MUTED, NEXT, PREV, REPEAT, REPEAT_ONE, SHUFFLE, VOLUME, glyph_button,
    play_button, status,
};
use crate::showcase::music::model::{format_time, library};
use crate::showcase::music::player::{Player, Repeat};
use crate::showcase::music::state::Music;
use crate::store::locale;

/// Below this window width the volume control is left to the device's
/// own buttons, as phone players do.
const VOLUME_MIN_WIDTH: f32 = 600.0;

/// The app's slider look, over a value read and written through closures
/// (the shared ui slider holds whole steps of one `Signal<f64>`).
fn bar_slider(
    name: &'static str,
    value: impl Fn() -> f64 + 'static,
    max: impl Fn() -> f64 + 'static,
    on_change: impl Fn(f64) + 'static,
) -> impl IntoElement {
    slider()
        .value(move || Some(SliderValue::Single(value())))
        .on_change(move |next: &SliderValue| on_change(next.start()))
        .min(0.0)
        .max(max)
        .step(1.0)
        .accessibility_label(name)
        .flex_1()
        .min_w(px(80.0))
        .rounded_full()
        .focus(|s| {
            s.outline(px(2.0))
                .outline_offset(px(2.0))
                .outline_color(move || theme().ring)
        })
        .track_style(|s| s.h(px(24.0)).justify_center())
        .indicator_style(|s| s.h(px(4.0)).rounded_full().bg(move || theme().muted))
        .range_style(|s| s.rounded_full().bg(move || theme().primary))
        .thumb_style(|s| {
            s.size(px(14.0))
                .rounded_full()
                .bg(move || theme().background)
                .border_2()
                .border_color(move || theme().primary)
                .shadow_sm()
        })
}

pub fn now_playing_bar(music: Music) -> impl IntoElement {
    let p = music.player;
    let current = computed(move || p.with(Player::current));
    let playing = move || p.with(Player::playing);
    let liked = move || {
        current
            .get()
            .is_some_and(|t| p.with(|p| p.liked.contains(&t)))
    };
    let position = move || p.with(|p| p.position_ms);
    let duration = move || p.with(Player::duration_ms);
    let unmuted = stored(0.8_f32);
    view()
        .test_id("music-bar")
        .flex_col()
        .gap_1()
        .px_4()
        .py_2()
        .border_t_1()
        .border_color(move || theme().border)
        .bg(move || theme().card)
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap_x(px(16.0))
                .gap_y(px(4.0))
                .child(
                    view()
                        .flex_row()
                        .items_center()
                        .gap_3()
                        .flex_grow(1.0)
                        .basis(px(220.0))
                        .min_w(px(0.0))
                        .child(now_cover(music))
                        .child(
                            view()
                                .flex_1()
                                .min_w(px(0.0))
                                .child(
                                    text(move || {
                                        current.get().map_or_else(
                                            locale::text("music.nothing_playing"),
                                            |t| library().title(t),
                                        )
                                    })
                                    .text_sm()
                                    .font_weight(FontWeight::MEDIUM)
                                    .number_of_lines(1)
                                    .text_color(move || theme().foreground),
                                )
                                .child(
                                    text(move || match current.get() {
                                        Some(t) => format!(
                                            "{} · {}",
                                            library().artist(t),
                                            p.with(|p| context_label(&p.context_name))
                                        ),
                                        None => locale::text("music.pick_album")(),
                                    })
                                    .text_xs()
                                    .number_of_lines(1)
                                    .text_color(move || theme().muted_foreground),
                                ),
                        )
                        .child(when(
                            move || current.get().is_some(),
                            move || {
                                glyph_button(
                                    move || if liked() { HEART_FILLED } else { HEART },
                                    move || if liked() { "Unlike" } else { "Like" },
                                    liked,
                                    move || {
                                        if let Some(t) = current.get_untracked() {
                                            music.act(|p| p.toggle_like(t));
                                        }
                                    },
                                )
                            },
                        )),
                )
                .child(
                    view()
                        .flex_row()
                        .items_center()
                        .gap_1()
                        .child(glyph_button(
                            || SHUFFLE,
                            move || {
                                if p.with(|p| p.shuffle) {
                                    "Shuffle on"
                                } else {
                                    "Shuffle off"
                                }
                            },
                            move || p.with(|p| p.shuffle),
                            move || music.act(|p| p.set_shuffle(!p.shuffle)),
                        ))
                        .child(glyph_button(
                            || PREV,
                            "Previous",
                            || false,
                            move || music.act(Player::previous),
                        ))
                        .child(play_button(playing, move || music.act(Player::toggle)))
                        .child(glyph_button(
                            || NEXT,
                            "Next",
                            || false,
                            move || music.act(Player::next),
                        ))
                        .child(glyph_button(
                            move || {
                                if p.with(|p| p.repeat) == Repeat::One {
                                    REPEAT_ONE
                                } else {
                                    REPEAT
                                }
                            },
                            move || p.with(|p| p.repeat.name()),
                            move || p.with(|p| p.repeat) != Repeat::Off,
                            move || music.act(Player::cycle_repeat),
                        )),
                )
                .child(when(
                    move || window().width.0 >= VOLUME_MIN_WIDTH,
                    move || {
                        let volume = move || p.with(|p| p.volume);
                        view()
                            .flex_row()
                            .items_center()
                            .gap_1()
                            .w(px(200.0))
                            .child(glyph_button(
                                move || if volume() == 0.0 { MUTED } else { VOLUME },
                                move || if volume() == 0.0 { "Unmute" } else { "Mute" },
                                || false,
                                move || {
                                    let now = volume();
                                    if now > 0.0 {
                                        unmuted.replace(now);
                                        music.act(|p| p.set_volume(0.0));
                                    } else {
                                        let back = unmuted.get();
                                        music.act(|p| p.set_volume(back));
                                    }
                                },
                            ))
                            .child(bar_slider(
                                "Volume",
                                move || (volume() * 100.0).round() as f64,
                                || 100.0,
                                move |v| music.act(|p| p.set_volume(v as f32 / 100.0)),
                            ))
                            .child(status("music-volume", move || {
                                format!("{}%", (volume() * 100.0).round())
                            }))
                    },
                )),
        )
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_2()
                .child(time_label("music-elapsed", move || format_time(position())))
                .child(bar_slider(
                    "Seek",
                    move || (position() / 1000) as f64,
                    move || (duration() / 1000).max(1) as f64,
                    move |secs| music.act(|p| p.seek(secs as u64 * 1000)),
                ))
                .child(time_label("music-remaining", move || {
                    format!("-{}", format_time(duration().saturating_sub(position())))
                })),
        )
}

fn time_label(id: &'static str, value: impl Fn() -> String + 'static) -> impl IntoElement {
    view().test_id(id).w(px(44.0)).child(
        text(value)
            .text_xs()
            .tabular_nums()
            .text_color(move || theme().muted_foreground),
    )
}
