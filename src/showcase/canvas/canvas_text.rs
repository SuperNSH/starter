use nsh_base::theme;
use nsh_core::{
    Points,
    canvas::{CanvasTextAlign, CanvasTextBaseline},
    prelude::*,
};

use super::{Palette, caption, section};
use crate::store::locale;

const SIZES: [f32; 3] = [14.0, 20.0, 28.0];

const ROW: f32 = 26.0 + (SIZES[0] + SIZES[1] + SIZES[2]) * 1.5 + 14.0;

fn outline_fits(height: f32) -> bool {
    height > ROW + 40.0
}

fn draw(width: f32, height: f32) -> Painter {
    let c = Palette::now();
    let mut p = Painter::new();
    let mut baseline = 26.0;
    for size in SIZES {
        p = p
            .stroke_color(c.border.opacity(0.6))
            .line_width(1.0)
            .begin_path()
            .move_to(12.0, baseline)
            .line_to(width - 12.0, baseline)
            .stroke()
            .font(&format!("{size}px system-ui"))
            .fill_color(c.foreground)
            .text_align(CanvasTextAlign::Left)
            .text_baseline(CanvasTextBaseline::Alphabetic)
            .fill_text(&format!("{size} pt on the rule"), 12.0, baseline);
        baseline += size * 1.5;
    }
    let row = ROW;
    let label = "aligned";
    for (align, anchor) in [
        (CanvasTextAlign::Left, 12.0),
        (CanvasTextAlign::Center, width / 2.0),
        (CanvasTextAlign::Right, width - 12.0),
    ] {
        p = p
            .font("16px system-ui")
            .fill_color(c.series[1])
            .text_align(align)
            .text_baseline(CanvasTextBaseline::Middle)
            .fill_text(label, anchor, row);
    }
    if outline_fits(height) {
        p = p
            .font("26px system-ui")
            .stroke_color(c.series[0])
            .line_width(1.0)
            .text_align(CanvasTextAlign::Center)
            .text_baseline(CanvasTextBaseline::Middle)
            .stroke_text("outlined", width / 2.0, row + 38.0);
    }
    p
}

const HEIGHT: f32 = 180.0;

#[component]
pub(crate) fn TextOnCanvas() -> impl IntoElement {
    let canvas_width = signal(0.0_f32);
    let height = HEIGHT;
    let canvas = canvas(move || draw(canvas_width.get(), height))
        .h(px(height))
        .test_id("canvas-text")
        .label("Text specimen")
        .on_layout(move |frame: &Bounds<Points>| canvas_width.set(frame.size.width.0))
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().muted);
    view().child(section(
        locale::text("canvas.text.title"),
        locale::text("canvas.text.subtitle"),
        view().gap_3().child(canvas).child(caption(
            "canvas-text-note",
            locale::text("canvas.text.note"),
        )),
    ))
}

#[cfg(test)]
mod tests {
    #[test]
    fn the_shipped_height_has_room_for_the_outline() {
        assert!(super::outline_fits(super::HEIGHT));
    }
}
