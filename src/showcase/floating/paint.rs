//! The mini paint canvas under the palettes: it draws the marks of the
//! visible layers, and a press draws with whatever the palettes picked.

use nsh_base::theme;
use nsh_core::{
    Bounds, Points,
    canvas::{LineCap, LineJoin},
    prelude::*,
};

use super::state::{Paint, Tool};
use super::view::Floating;

/// Swatch `i`'s color: the ink is the foreground, the rest are the chart
/// tokens, so the swatches follow the theme and the appearance.
pub(crate) fn swatch_color(i: usize) -> AdaptiveColor {
    let t = theme();
    match i {
        1 => t.chart_1,
        2 => t.chart_2,
        3 => t.chart_3,
        4 => t.chart_4,
        5 => t.chart_5,
        _ => t.foreground,
    }
}

/// The canvas's picture: a dot grid, then each visible layer's marks.
fn draw(width: f32, height: f32, paint: &Paint) -> Painter {
    let mut p = Painter::new().fill_color(color(theme().border));
    let mut x = 12.0;
    while x < width {
        let mut y = 12.0;
        while y < height {
            p = p.fill_rect(x - 0.75, y - 0.75, 1.5, 1.5);
            y += 24.0;
        }
        x += 24.0;
    }
    for layer in 0..paint.visible.len() {
        if !paint.visible[layer] {
            continue;
        }
        for mark in paint.marks.iter().filter(|m| m.layer == layer) {
            let ink = color(swatch_color(mark.swatch));
            p = p
                .stroke_color(ink)
                .line_width(mark.tool.width())
                .line_cap(LineCap::Round)
                .line_join(LineJoin::Round);
            if mark.tool == Tool::Rectangle {
                let (Some(a), Some(b)) = (mark.points.first(), mark.points.last()) else {
                    continue;
                };
                let rect = Bounds::new(
                    point(px(a.0.min(b.0)), px(a.1.min(b.1))),
                    size(px((a.0 - b.0).abs()), px((a.1 - b.1).abs())),
                );
                p = p.fill_color(ink.opacity(0.15)).fill_rect(
                    rect.origin.x.0,
                    rect.origin.y.0,
                    rect.size.width.0,
                    rect.size.height.0,
                );
                p = p.stroke_rect(rect);
                continue;
            }
            p = p.begin_path();
            for (i, &(x, y)) in mark.points.iter().enumerate() {
                p = if i == 0 {
                    p.move_to(x, y)
                } else {
                    p.line_to(x, y)
                };
            }
            // A single press is a dot: a zero-length path draws nothing.
            if mark.points.len() == 1 {
                p = p.line_to(mark.points[0].0 + 0.1, mark.points[0].1);
            }
            p = p.stroke();
        }
    }
    p
}

/// The canvas, filling the workspace under the palettes. It counts its own
/// repaints for the HUD in a stored value: a binding must not write signals.
pub(crate) fn paint_canvas(f: Floating) -> impl IntoElement {
    let width = signal(0.0_f32);
    let height = signal(0.0_f32);
    let repaints = f.repaints;
    canvas(move || {
        repaints.with(|n| *n += 1);
        f.paint.with(|paint| draw(width.get(), height.get(), paint))
    })
    .absolute()
    .top_0()
    .left_0()
    .right_0()
    .bottom_0()
    .test_id("floating-canvas")
    .label("Paint canvas")
    .on_layout(move |frame: &Bounds<Points>| {
        width.set(frame.size.width.0);
        height.set(frame.size.height.0);
    })
    // The page must not scroll while a mark is being drawn.
    .claim_touches(TouchClaim::on_start())
    .keep_touches(true)
    .on_responder_grant(move |e: &ResponderEvent| {
        let at = (e.location.x.0, e.location.y.0);
        f.cursor.set(Some(at));
        f.paint.update(|p| p.begin(at));
    })
    .on_responder_move(move |e: &ResponderEvent| {
        let at = (e.location.x.0, e.location.y.0);
        f.cursor.set(Some(at));
        f.paint.update(|p| p.extend(at));
    })
}
