use std::f32::consts::TAU;

use nsh_base::theme;
use nsh_core::{Bounds, Points, canvas::LineCap, prelude::*};

use super::catalog::WidgetSize;

pub(crate) fn hms(unix_ms: f64) -> (u32, u32, u32) {
    let seconds = (unix_ms / 1000.0).floor().rem_euclid(86_400.0) as u32;
    (seconds / 3600, seconds / 60 % 60, seconds % 60)
}

pub(crate) fn digital(unix_ms: f64) -> String {
    let (h, m, s) = hms(unix_ms);
    format!("{h:02}:{m:02}:{s:02}")
}

pub(crate) fn hand_angles(unix_ms: f64) -> (f32, f32, f32) {
    let (h, m, s) = hms(unix_ms);
    let seconds = s as f32;
    let minutes = m as f32 + seconds / 60.0;
    let hours = (h % 12) as f32 + minutes / 60.0;
    (
        hours / 12.0 * TAU,
        minutes / 60.0 * TAU,
        seconds / 60.0 * TAU,
    )
}

fn hand(p: Painter, c: (f32, f32), angle: f32, length: f32, width: f32, ink: Hsla) -> Painter {
    let a = angle - TAU / 4.0;
    p.stroke_color(ink)
        .line_width(width)
        .line_cap(LineCap::Round)
        .begin_path()
        .move_to(c.0, c.1)
        .line_to(c.0 + a.cos() * length, c.1 + a.sin() * length)
        .stroke()
}

fn face(side: f32, unix_ms: f64) -> Painter {
    let t = theme();
    let (fg, muted, accent, border) = (
        color(t.foreground),
        color(t.muted_foreground),
        color(t.primary),
        color(t.border),
    );
    let c = (side / 2.0, side / 2.0);
    let r = (side / 2.0 - 4.0).max(0.0);
    let mut p = Painter::new()
        .stroke_color(border)
        .line_width(2.0)
        .begin_path()
        .arc(c.0, c.1, r, 0.0, TAU)
        .stroke();
    for mark in 0..60 {
        let a = mark as f32 / 60.0 * TAU;
        let (inner, width, ink) = if mark % 5 == 0 {
            (r * 0.82, 2.0, fg)
        } else {
            (r * 0.9, 1.0, muted)
        };
        p = p
            .stroke_color(ink)
            .line_width(width)
            .begin_path()
            .move_to(c.0 + a.sin() * inner, c.1 - a.cos() * inner)
            .line_to(c.0 + a.sin() * r * 0.96, c.1 - a.cos() * r * 0.96)
            .stroke();
    }
    let (h, m, s) = hand_angles(unix_ms);
    p = hand(p, c, h, r * 0.5, 4.0, fg);
    p = hand(p, c, m, r * 0.75, 3.0, fg);
    p = hand(p, c, s, r * 0.85, 1.5, accent);
    p.fill_color(accent)
        .begin_path()
        .arc(c.0, c.1, 3.5, 0.0, TAU)
        .fill()
}

pub(crate) fn clock_widget(
    now_ms: Signal<f64>,
    size: impl Fn() -> WidgetSize + Copy + 'static,
) -> impl IntoElement {
    let side = signal(0.0_f32);
    let dial = canvas(move || face(side.get(), now_ms.get()))
        .size(move || {
            if size() == WidgetSize::L {
                px(180.0)
            } else {
                px(112.0)
            }
        })
        .label(move || format!("Analog clock, {}", digital(now_ms.get())))
        .on_layout(move |frame: &Bounds<Points>| side.set(frame.size.width.0));
    view()
        .flex_1()
        .flex_row()
        .items_center()
        .justify_center()
        .gap_4()
        .child(dial)
        .child(when(
            move || size() != WidgetSize::S,
            move || {
                view()
                    .flex_col()
                    .gap_1()
                    .child(
                        text(move || digital(now_ms.get()))
                            .text_2xl()
                            .font_weight(FontWeight::SEMIBOLD)
                            .tabular_nums()
                            .test_id("system-clock-digital")
                            .text_color(move || theme().foreground),
                    )
                    .child(
                        text("UTC")
                            .text_xs()
                            .text_color(move || theme().muted_foreground),
                    )
            },
        ))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_time_of_day_wraps_at_midnight() {
        assert_eq!(digital(0.0), "00:00:00");
        assert_eq!(digital(65_000.0), "00:01:05");
        assert_eq!(digital(86_400_000.0 + 3_723_999.0), "01:02:03");
    }

    #[test]
    fn the_hands_point_where_a_clock_does() {
        let (h, m, s) = hand_angles(0.0);
        assert_eq!((h, m, s), (0.0, 0.0, 0.0));
        let (h, m, s) = hand_angles(10_830_000.0);
        assert!((s - TAU / 2.0).abs() < 1e-5);
        assert!((m - TAU * 0.5 / 60.0).abs() < 1e-5);
        assert!(h > TAU / 4.0 && h < TAU / 4.0 + 0.01);
    }
}
