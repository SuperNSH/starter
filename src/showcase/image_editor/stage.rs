//! The stage: the document as an `image` of its pixel buffer, zoomed and
//! panned, with a canvas over it that takes the pointer and previews what
//! a drag will draw (a shape, the crop rectangle).

use std::{cell::Cell, rc::Rc, time::Duration};

use nsh_base::theme;
use nsh_core::{
    Bounds, Points, ResizeMode,
    canvas::{CanvasTextAlign, CanvasTextBaseline, LineCap},
    element::ImageSrc,
    prelude::*,
};

use super::{
    doc::Pixels,
    state::{Editor, Tool, swatch_color},
};

/// How long the controls rest before the stage adjusts every pixel.
const SETTLE: Duration = Duration::from_millis(120);

/// The stage's height: a phone keeps room for the controls below it.
fn stage_height() -> f32 {
    if is_desktop() { 440.0 } else { 320.0 }
}

fn rect(x: f32, y: f32, w: f32, h: f32) -> Bounds<Points> {
    Bounds::new(point(px(x), px(y)), size(px(w), px(h)))
}

/// What the overlay draws: the document's frame, the shape a drag spans,
/// and the crop rectangle with the outside dimmed.
fn overlay(ed: Editor) -> Painter {
    let (z, pan, (sw, sh)) = (ed.zoom.get(), ed.pan.get(), ed.stage.get());
    let doc = ed.history.with(|h| h.current());
    let (dw, dh) = (doc.w as f32 * z, doc.h as f32 * z);
    let screen = |p: (f32, f32)| (pan.0 + p.0 * z, pan.1 + p.1 * z);
    let border = color(theme().border);
    let mut p = Painter::new()
        .stroke_color(border)
        .line_width(1.0)
        .stroke_rect(rect(pan.0 - 0.5, pan.1 - 0.5, dw + 1.0, dh + 1.0));
    let tool = ed.tool.get();
    if let Some(drag) = ed.drag.get().filter(|_| tool.spans() && tool != Tool::Crop) {
        let (a, b) = (screen(drag.start), screen(drag.now));
        p = p
            .stroke_color(swatch_color(ed.swatch.get()))
            .line_width((ed.size.get() as f32 * z).max(1.0))
            .line_cap(LineCap::Round)
            .begin_path();
        p = match tool {
            Tool::Line => p.move_to(a.0, a.1).line_to(b.0, b.1),
            Tool::Rect => p.rect(rect(
                a.0.min(b.0),
                a.1.min(b.1),
                (b.0 - a.0).abs(),
                (b.1 - a.1).abs(),
            )),
            _ => p.ellipse(
                point(px((a.0 + b.0) / 2.0), px((a.1 + b.1) / 2.0)),
                size(px((b.0 - a.0).abs() / 2.0), px((b.1 - a.1).abs() / 2.0)),
                Radians(0.0),
                Radians(0.0),
                Radians(std::f32::consts::TAU),
                false,
            ),
        };
        p = p.stroke();
    }
    // The crop: the drag while it runs, the rectangle waiting for Apply.
    let span = match (tool, ed.drag.get(), ed.crop.get()) {
        (Tool::Crop, Some(d), _) => Some((d.start, d.now)),
        (_, _, Some(r)) => Some((
            (r.x as f32, r.y as f32),
            ((r.x + r.w) as f32, (r.y + r.h) as f32),
        )),
        _ => None,
    };
    if let Some((a, b)) = span {
        let (a, b) = (screen(a), screen(b));
        let (x0, y0, x1, y1) = (a.0.min(b.0), a.1.min(b.1), a.0.max(b.0), a.1.max(b.1));
        let dim = color(theme().background).opacity(0.6);
        p = p
            .fill_color(dim)
            .fill_rect(0.0, 0.0, sw, y0)
            .fill_rect(0.0, y1, sw, sh - y1)
            .fill_rect(0.0, y0, x0, y1 - y0)
            .fill_rect(x1, y0, sw - x1, y1 - y0)
            .stroke_color(color(theme().foreground))
            .line_width(1.0)
            .line_dash(&[px(4.0), px(3.0)])
            .stroke_rect(rect(x0, y0, x1 - x0, y1 - y0))
            .line_dash(&[]);
        let (w, h) = (((x1 - x0) / z).round(), ((y1 - y0) / z).round());
        p = p
            .font("12px system-ui")
            .fill_color(color(theme().foreground))
            .text_align(CanvasTextAlign::Left)
            .text_baseline(CanvasTextBaseline::Bottom)
            .fill_text(&format!("{w} × {h}"), x0 + 2.0, (y0 - 4.0).max(14.0));
    }
    p
}

/// The stage: a fixed-height box clipping the zoomed document.
pub(crate) fn stage(ed: Editor) -> impl IntoElement {
    // A slider drag moves the controls many times a second; the stage
    // adjusts every pixel only once they rest for SETTLE.
    let pending = Rc::new(Cell::new(0u64));
    effect(move || {
        let a = ed.adjust();
        let n = pending.get() + 1;
        pending.set(n);
        if a.is_identity() {
            ed.settled.set(a);
            return;
        }
        let pending = pending.clone();
        set_timeout(SETTLE, move || {
            if pending.get() == n {
                ed.settled.set(a);
            }
        });
    });
    // A whole redraw per step, settled change or Before; strokes patch
    // their own box (`Editor::moved`).
    effect(move || {
        ed.history.with(|_| ());
        let _ = (ed.settled.get(), ed.before.get());
        untracked(|| ed.redraw());
    });
    let shown = ed.shown;
    let picture = image(move || {
        let img = shown.get();
        ImageSrc::rgba(img.w, img.h, Pixels(img))
    })
    .object_fit(ResizeMode::Stretch)
    .absolute()
    .left(move || px(ed.pan.get().0))
    .top(move || px(ed.pan.get().1))
    .w(move || px(shown.with(|i| i.w) as f32 * ed.zoom.get()))
    .h(move || px(shown.with(|i| i.h) as f32 * ed.zoom.get()))
    .pointer_events(PointerEvents::None);
    let input = canvas(move || overlay(ed))
        .absolute()
        .top_0()
        .left_0()
        .right_0()
        .bottom_0()
        .test_id("editor-canvas")
        .label("Image document")
        // The page must not scroll while a tool drags.
        .claim_touches(TouchClaim::on_start())
        .keep_touches(true)
        .on_responder_grant(move |e: &ResponderEvent| ed.press((e.location.x.0, e.location.y.0)))
        .on_responder_move(move |e: &ResponderEvent| ed.moved((e.location.x.0, e.location.y.0)))
        .on_responder_release(move |_: &ResponderEvent| ed.release())
        .on_responder_terminate(move |_: &ResponderEvent| ed.release());
    view()
        .relative()
        .w_full()
        .h(px(stage_height()))
        .overflow_hidden()
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().muted)
        .test_id("editor-stage")
        .on_layout(move |frame: &Bounds<Points>| {
            let next = (frame.size.width.0, frame.size.height.0);
            if ed.stage.get_untracked() != next {
                ed.stage.set(next);
                ed.fit();
            }
        })
        .child(picture)
        .child(input)
}
