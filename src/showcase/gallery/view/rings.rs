//! Circular progress and spinner variants: a ring whose arc follows a
//! value, a button that carries one, and spinners in several colors,
//! sizes, an icon and other motions.

use std::time::Duration;

use nsh_core::element::ImageSrc;

use super::*;

/// The arc of a ring `pct` percent around, from the top, as SVG stroked
/// in `currentColor` so the caller's text color tints it.
pub(super) fn arc_markup(pct: f32) -> String {
    let pct = pct.clamp(0.0, 100.0);
    // The circle's circumference at r=10 is 2π·10.
    let length = std::f32::consts::TAU * 10.0;
    let shown = length * pct / 100.0;
    format!(
        r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-dasharray="{shown:.2} {length:.2}" transform="rotate(-90 12 12)"/></svg>"#
    )
}

const TRACK: &str = r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="3"/></svg>"#;

/// A circular progress ring `size` points across, at `value` percent.
pub(super) fn ring(
    value: impl Fn() -> f32 + Copy + 'static,
    size: f32,
    color: fn() -> AdaptiveColor,
) -> impl IntoElement {
    view()
        .size(px(size))
        .role(AccessibilityRole::Progressbar)
        .label("Progress")
        .accessibility_value(move || {
            Some(nsh_core::AccessibilityValue {
                min: Some(0.0),
                max: Some(100.0),
                now: Some(value()),
                text: None,
            })
        })
        .child(
            svg(ImageSrc::svg_markup(TRACK))
                .absolute()
                .inset_0()
                .text_color(move || theme().muted),
        )
        .child(
            svg(move || ImageSrc::svg_markup(&arc_markup(value())))
                .absolute()
                .inset_0()
                .text_color(color),
        )
}

const LOADER: &str = crate::ui::icons::lucide!(r#"<path d="M21 12a9 9 0 1 1-6.219-8.56"/>"#);

fn spinner_tinted(size: f32, color: fn() -> AdaptiveColor) -> impl IntoElement {
    view()
        .size(px(size))
        .rounded_full()
        .border_2()
        .border_color(move || color().opacity(0.25))
        .animate_spin()
        .label("Loading")
        .child(
            view()
                .absolute()
                .top(px(-2.0))
                .left(px(size / 2.0 - 3.0))
                .size(px(4.0))
                .rounded_full()
                .bg(color),
        )
}

fn dots(animation: fn(nsh_core::element::View) -> nsh_core::element::View) -> impl IntoElement {
    view()
        .flex_row()
        .gap_1()
        .label("Loading")
        .children((0..3).map(move |_| {
            animation(
                view()
                    .size(px(6.0))
                    .rounded_full()
                    .bg(move || theme().primary),
            )
        }))
}

fn labeled(caption: impl IntoReactive<SharedString>, mark: impl IntoElement) -> impl IntoElement {
    view()
        .items_center()
        .gap_1p5()
        .min_w(px(64.0))
        .child(
            view()
                .h(px(36.0))
                .items_center()
                .justify_center()
                .child(mark),
        )
        .child(text::muted(caption))
}

pub(super) fn rings_section() -> impl IntoElement {
    let analysis = signal(0.0_f32);
    let installing = signal(None::<f32>);
    effect(move || {
        set_interval(Duration::from_millis(250), move || {
            if let Some(at) = installing.get_untracked() {
                let next = at + 10.0;
                installing.set((next < 100.0).then_some(next));
            }
        });
    });
    let presets = [0.0, 25.0, 50.0, 75.0, 100.0];
    layout::section(
        heading("Progress and spinners"),
        view()
            .flex_col()
            .gap_4()
            .child(text::label(locale::text("gallery.rings.circular")))
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .gap_4()
                    .child(ring(move || analysis.get(), 48.0, || theme().primary))
                    .child(
                        view()
                            .flex_1()
                            .gap_1()
                            .child(text::body(move || {
                                if analysis.get() >= 100.0 {
                                    tf("gallery.rings.analysis_done", &[])
                                } else {
                                    let pct = analysis.get().to_string();
                                    tf("gallery.rings.analyzing", &[("pct", pct)])
                                }
                            }))
                            .child(text::muted(locale::text("gallery.rings.scanning"))),
                    ),
            )
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .children(presets.map(|pct| {
                        button::choice_button(
                            format!("{pct} %"),
                            match pct as u32 {
                                0 => "Ring at 0",
                                25 => "Ring at 25",
                                50 => "Ring at 50",
                                75 => "Ring at 75",
                                _ => "Ring at 100",
                            },
                            move || analysis.get() == pct,
                            false,
                            move || analysis.set(pct),
                        )
                    })),
            )
            .child(text::label(locale::text("gallery.rings.button")))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_3()
                    .child(
                        button::button_with(
                            move || match installing.get() {
                                Some(at) => {
                                    tf("gallery.rings.installing", &[("pct", at.to_string())])
                                }
                                None => tf("gallery.rings.install", &[]),
                            },
                            button::ButtonVariant::Primary,
                            button::ButtonSize::Medium,
                            move || installing.get().is_some(),
                            Some("Install update"),
                            move || installing.set(Some(0.0)),
                        )
                        .child(when(
                            move || installing.get().is_some(),
                            move || {
                                ring(
                                    move || installing.get().unwrap_or(0.0),
                                    16.0,
                                    || theme().primary_foreground,
                                )
                            },
                        )),
                    )
                    .child(ring(|| 50.0, 20.0, || theme().primary))
                    .child(ring(|| 80.0, 20.0, crate::ui::tokens::success)),
            )
            .child(text::label(locale::text("gallery.rings.spinners")))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_4()
                    .child(labeled(
                        locale::text("gallery.rings.default"),
                        spinner(20.0),
                    ))
                    .child(labeled(
                        locale::text("gallery.rings.success"),
                        spinner_tinted(20.0, crate::ui::tokens::success),
                    ))
                    .child(labeled(
                        locale::text("gallery.rings.warning"),
                        spinner_tinted(20.0, crate::ui::tokens::warning),
                    ))
                    .child(labeled(
                        locale::text("gallery.rings.danger"),
                        spinner_tinted(20.0, || theme().destructive),
                    ))
                    .child(labeled("12 pt", spinner(12.0)))
                    .child(labeled("36 pt", spinner(36.0)))
                    .child(labeled(
                        locale::text("gallery.rings.icon"),
                        svg(ImageSrc::svg_markup(LOADER))
                            .size(px(20.0))
                            .text_color(move || theme().primary)
                            .animate_spin()
                            .label("Loading"),
                    ))
                    .child(labeled(
                        locale::text("gallery.rings.pulse"),
                        dots(|v| v.animate_pulse()),
                    ))
                    .child(labeled(
                        locale::text("gallery.rings.bounce"),
                        dots(|v| v.animate_bounce()),
                    ))
                    .child(labeled(
                        locale::text("gallery.rings.ping"),
                        dots(|v| v.animate_ping()),
                    )),
            ),
    )
}

#[cfg(test)]
mod tests {
    use super::arc_markup;

    #[test]
    fn the_arc_covers_its_share_of_the_circle() {
        assert!(arc_markup(0.0).contains("stroke-dasharray=\"0.00 62.83\""));
        assert!(arc_markup(50.0).contains("stroke-dasharray=\"31.42 62.83\""));
        assert!(arc_markup(150.0).contains("stroke-dasharray=\"62.83 62.83\""));
    }
}
