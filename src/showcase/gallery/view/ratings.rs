//! Rating and sliders: a star rating (default, disabled, colored), a
//! range slider with two thumbs, a vertical slider and a logarithmic one.

use nsh_base::{SliderScale, SliderValue, slider as base_slider};
use nsh_core::geometry::Axis;

use super::*;

const STAR: &str = "★";

/// `count` stars, the first `value` lit; pressing star n sets n, pressing
/// the lit last star again clears it.
fn rating(
    name: &'static str,
    value: Signal<u32>,
    disabled: bool,
    lit: fn() -> AdaptiveColor,
) -> impl IntoElement {
    view()
        .flex_row()
        .gap_0p5()
        .label(name)
        .children((1..=5_u32).map(move |n| {
            nsh_base::button()
                .on_press(move || value.set(if value.get_untracked() == n { 0 } else { n }))
                .disabled(disabled)
                .accessibility_label(format!("{name}: {n} of 5"))
                .selected(move || value.get() >= n)
                .min_w(px(28.0))
                .min_h(px(28.0))
                .items_center()
                .justify_center()
                .rounded_sm()
                .hover(|s| s.bg(move || theme().accent))
                .focus(|s| s.outline(px(2.0)).outline_color(move || theme().ring))
                .disabled_style(|s| s.opacity(0.5))
                .child(text(STAR).text_lg().text_color(move || {
                    if value.get() >= n {
                        lit()
                    } else {
                        theme().muted
                    }
                }))
        }))
}

/// A slider's parts styled as the app's: a rail, its range and thumbs.
fn styled(slider: nsh_base::SliderElement, vertical: bool) -> nsh_base::SliderElement {
    slider
        .rounded_full()
        .focus(|s| {
            s.outline(px(2.0))
                .outline_offset(px(2.0))
                .outline_color(move || theme().ring)
        })
        .track_style(move |s| {
            if vertical {
                s.w(px(24.0)).h(px(160.0)).items_center()
            } else {
                s.h(px(24.0)).justify_center()
            }
        })
        .indicator_style(move |s| {
            let s = if vertical {
                s.w(px(6.0)).h_full()
            } else {
                s.h(px(6.0))
            };
            s.rounded_full().bg(move || theme().muted)
        })
        .range_style(|s| s.rounded_full().bg(move || theme().primary))
        .thumb_style(|s| {
            s.size(px(18.0))
                .rounded_full()
                .bg(move || theme().background)
                .border_2()
                .border_color(move || theme().primary)
                .shadow_sm()
        })
}

pub(super) fn ratings_section() -> impl IntoElement {
    let stars = signal(3_u32);
    let fixed = signal(4_u32);
    let mood = signal(2_u32);
    let price = signal((20.0_f64, 80.0_f64));
    let released = signal(None::<(f64, f64)>);
    let level = signal(40.0_f64);
    let speed = signal(1.0_f64);
    layout::section(
        heading("Rating and sliders"),
        view()
            .flex_col()
            .gap_4()
            .child(text::label(locale::text("gallery.ratings.rating")))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_4()
                    .child(rating("Rating", stars, false, crate::ui::tokens::warning))
                    .child(rating(
                        "Locked rating",
                        fixed,
                        true,
                        crate::ui::tokens::warning,
                    ))
                    .child(rating("Mood", mood, false, || theme().destructive)),
            )
            .child(text::muted(move || {
                tf("gallery.ratings.rated", &[("n", stars.get().to_string())])
            }))
            .child(text::label(locale::text("gallery.ratings.range")))
            .child(styled(
                base_slider()
                    .value(move || {
                        let (a, b) = price.get();
                        Some(SliderValue::Range(a, b))
                    })
                    .on_change(move |next: &SliderValue| price.set((next.start(), next.end())))
                    .on_change_end(move |next: &SliderValue| {
                        released.set(Some((next.start(), next.end())))
                    })
                    .min(0.0)
                    .max(100.0)
                    .step(5.0)
                    .start_accessibility_label("Lowest price")
                    .accessibility_label("Highest price"),
                false,
            ))
            .child(text::muted(move || {
                let (a, b) = price.get();
                let price = tf(
                    "gallery.ratings.price",
                    &[("low", a.to_string()), ("high", b.to_string())],
                );
                match released.get() {
                    Some((x, y)) => {
                        let args = [("low", x.to_string()), ("high", y.to_string())];
                        format!("{price}{}", tf("gallery.ratings.released", &args))
                    }
                    None => price,
                }
            }))
            .child(text::label(locale::text("gallery.ratings.vertical_log")))
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .gap_6()
                    .child(styled(
                        base_slider()
                            .axis(Axis::Vertical)
                            .value(move || Some(SliderValue::Single(level.get())))
                            .on_change(move |next: &SliderValue| level.set(next.start()))
                            .min(0.0)
                            .max(100.0)
                            .step(10.0)
                            .accessibility_label("Level"),
                        true,
                    ))
                    .child(
                        view()
                            .flex_1()
                            .gap_2()
                            .child(text::muted(move || {
                                tf("gallery.ratings.level", &[("n", level.get().to_string())])
                            }))
                            .child(styled(
                                base_slider()
                                    .scale(SliderScale::Logarithmic)
                                    .value(move || Some(SliderValue::Single(speed.get())))
                                    .on_change(move |next: &SliderValue| speed.set(next.start()))
                                    .min(0.25)
                                    .max(4.0)
                                    .step(0.0)
                                    .accessibility_label("Speed"),
                                false,
                            ))
                            .child(text::muted(move || {
                                let n = format!("{:.2}", speed.get());
                                tf("gallery.ratings.speed", &[("n", n)])
                            })),
                    ),
            ),
    )
}
