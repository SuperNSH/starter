//! The spotlight: the dimmed backdrop with a hole and a ring around the
//! current target, and the callout card beside it. Mounted only while the
//! tour runs, with its keys (arrows, Return, Escape).

use nsh_base::theme;
use nsh_core::prelude::*;

use super::state::{Tour, TourOptOut};
use super::tour::{Rect, STEPS, bands, cutout, place_card};
use crate::store::locale;
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    controls::checkbox_row,
    text,
    tokens::backdrop,
};

/// The room left around the target inside the ring.
const PAD: f32 = 8.0;
/// The callout's widest, and its distance from the overlay's sides.
const CARD_W: f32 = 340.0;
const MARGIN: f32 = 16.0;

/// The overlay over the page while the tour runs.
pub fn overlay(tour: Tour) -> impl IntoElement {
    when(
        move || tour.progress.get().is_some(),
        move || spotlight(tour),
    )
}

fn spotlight(tour: Tour) -> impl IntoElement {
    on_key("right", move |_| tour.next());
    on_key("enter", move |_| tour.next());
    on_key("left", move |_| tour.back());
    on_key("escape", move |_| tour.close("tutorial.announce.closed"));
    let card_h = signal(180.0_f32);
    // Before the first measurement the hole is empty: the page is dimmed
    // whole and the card waits at the bottom.
    let hole = computed(move || {
        let (w, h) = tour.size.get();
        tour.spot.get().map_or(
            Rect {
                x: w / 2.0,
                y: h,
                w: 0.0,
                h: 0.0,
            },
            |spot| cutout(spot, PAD, w, h),
        )
    });
    let card_w = move || CARD_W.min(tour.size.get().0 - 2.0 * MARGIN).max(200.0);
    let card_at = computed(move || {
        let (w, h) = tour.size.get();
        place_card(hole.get(), card_w(), card_h.get(), w, h, MARGIN)
    });
    view()
        .absolute()
        .top_0()
        .left_0()
        .right_0()
        .bottom_0()
        .children((0..4).map(move |side| {
            band(move || bands(hole.get(), tour.size.get().0, tour.size.get().1)[side])
        }))
        .child(when(
            move || tour.spot.get().is_some(),
            move || ring(move || hole.get()),
        ))
        .child(
            view()
                .absolute()
                .left(move || px(card_at.get().0))
                .top(move || px(card_at.get().1))
                .w(move || px(card_w()))
                .on_layout(move |frame: &Bounds<Points>| card_h.set(frame.size.height.0))
                .child(callout(tour)),
        )
}

/// One dim band; it takes presses so the page under it stays still.
fn band(rect: impl Fn() -> Rect + Copy + 'static) -> impl IntoElement {
    view()
        .absolute()
        .left(move || px(rect().x))
        .top(move || px(rect().y))
        .w(move || px(rect().w))
        .h(move || px(rect().h))
        .bg(backdrop)
        .on_press(|| ())
}

fn ring(hole: impl Fn() -> Rect + Copy + 'static) -> impl IntoElement {
    view()
        .test_id("tutorial-ring")
        .absolute()
        .left(move || px(hole().x))
        .top(move || px(hole().y))
        .w(move || px(hole().w))
        .h(move || px(hole().h))
        .rounded_lg()
        .border_2()
        .border_color(move || theme().ring)
}

fn callout(tour: Tour) -> impl IntoElement {
    let progress = move || tour.progress.get();
    let step = move || progress().map_or(&STEPS[0], |p| &STEPS[p.at]);
    let first = move || progress().is_none_or(|p| p.is_first());
    let last = move || progress().is_some_and(|p| p.is_last());
    let opted_out = signal(tour.opt_out.get_untracked().0);
    effect(move || {
        let on = opted_out.get();
        tour.opt_out.set(TourOptOut(on));
        untracked(|| {
            let mut app_config = crate::store::config::load();
            if app_config.tutorial_dismissed != on {
                app_config.tutorial_dismissed = on;
                if let Err(error) = crate::store::config::save(&app_config) {
                    crate::store::errors::report_error(error);
                }
            }
        });
    });
    view()
        .test_id("tutorial-callout")
        .label("Tour")
        .gap_3()
        .p_4()
        .rounded_lg()
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().popover)
        .shadow_lg()
        .child(
            view()
                .flex_row()
                .items_center()
                .justify_between()
                .child(
                    text(move || {
                        locale::app_locale();
                        progress().map(|p| p.label()).unwrap_or_default()
                    })
                    .text_xs()
                    .accessibility_live_region(|| nsh_core::LiveRegion::Polite)
                    .text_color(move || theme().muted_foreground),
                )
                .child(dots(tour)),
        )
        .child(text::section_title(move || locale::text(step().title)()))
        .child(text::body(move || locale::text(step().body)()))
        // The row's label is its screen-reader name too: set as it mounts.
        .child(checkbox_row(
            locale::text("tutorial.dont_show")(),
            opted_out,
        ))
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_2()
                .child(button_with(
                    locale::text("tutorial.skip"),
                    ButtonVariant::Ghost,
                    ButtonSize::Small,
                    false,
                    Some("Skip the tour"),
                    move || tour.close("tutorial.announce.skipped"),
                ))
                .child(view().flex_1())
                .child(button_with(
                    locale::text("tutorial.back"),
                    ButtonVariant::Outline,
                    ButtonSize::Small,
                    first,
                    None,
                    move || tour.back(),
                ))
                .child(button_with(
                    move || {
                        SharedString::from(locale::text(if last() {
                            "tutorial.finish"
                        } else {
                            "tutorial.next"
                        })())
                    },
                    ButtonVariant::Primary,
                    ButtonSize::Small,
                    false,
                    None,
                    move || tour.next(),
                )),
        )
}

/// One dot per step, the current one filled.
fn dots(tour: Tour) -> impl IntoElement {
    view()
        .flex_row()
        .gap_1()
        .children((0..STEPS.len()).map(move |at| {
            let current = move || tour.progress.get().is_some_and(|p| p.at == at);
            view().size(px(6.0)).rounded_full().bg(move || {
                if current() {
                    theme().primary
                } else {
                    theme().border
                }
            })
        }))
}
