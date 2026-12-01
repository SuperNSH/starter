//! The board's drawing: the adaptive grid, the connectors and the notes
//! the index finds in view, at the level of detail the zoom calls for,
//! then the selection and the box being dragged out.

use nsh_base::theme;
use nsh_core::{
    Bounds,
    canvas::{CanvasTextAlign, CanvasTextBaseline, LineCap},
    prelude::*,
};

use super::content::{Board, Note};
use super::viewport::{Camera, Lod, Rect, grid_step};

/// The colors the board paints with, resolved for the appearance now;
/// built inside a binding, so a theme or appearance change redraws.
#[derive(Clone, Copy)]
pub(crate) struct Palette {
    pub card: Hsla,
    pub foreground: Hsla,
    pub muted: Hsla,
    pub border: Hsla,
    pub ring: Hsla,
    pub shadow: Hsla,
    pub tints: [Hsla; 5],
}

impl Palette {
    pub(crate) fn now() -> Self {
        let t = theme();
        Self {
            card: color(t.card),
            foreground: color(t.foreground),
            muted: color(t.muted_foreground),
            border: color(t.border),
            ring: color(t.ring),
            shadow: color(t.foreground).opacity(0.18),
            tints: [t.chart_1, t.chart_2, t.chart_3, t.chart_4, t.chart_5].map(color),
        }
    }
}

/// What the camera sees: the screen size, the selection and the box.
pub(crate) struct View<'a> {
    pub camera: Camera,
    pub size: (f32, f32),
    pub selection: &'a [u32],
    pub band: Option<Rect>,
}

fn bounds(x: f32, y: f32, w: f32, h: f32) -> Bounds<Points> {
    Bounds::new(point(px(x), px(y)), size(px(w), px(h)))
}

/// `s` cut to about `max` points at `font_px`, with an ellipsis: an
/// estimate (0.56 em a glyph), cheap enough for hundreds of cards a frame.
fn clip(s: &str, max: f32, font_px: f32) -> String {
    let fits = (max / (font_px * 0.56)).floor() as usize;
    if s.chars().count() <= fits {
        return s.to_owned();
    }
    let mut out: String = s.chars().take(fits.saturating_sub(1)).collect();
    out.push('…');
    out
}

/// The grid: minor lines fade in as they open up, every fourth is major.
fn grid(mut p: Painter, v: &View, c: &Palette) -> Painter {
    let cam = v.camera;
    let step = grid_step(cam.zoom);
    let seen = cam.visible(v.size);
    let fade = ((step * cam.zoom - 24.0) / 40.0).clamp(0.0, 1.0);
    let lines = |p: Painter, major: bool| {
        let mut p = p
            .stroke_color(c.border.opacity(if major { 0.9 } else { 0.5 * fade }))
            .line_width(1.0)
            .begin_path();
        let mut k = (seen.x / step).ceil() as i64;
        while (k as f32) * step <= seen.right() {
            if (k % 4 == 0) == major {
                let x = ((k as f32) * step - cam.x) * cam.zoom;
                p = p.move_to(x, 0.0).line_to(x, v.size.1);
            }
            k += 1;
        }
        let mut k = (seen.y / step).ceil() as i64;
        while (k as f32) * step <= seen.bottom() {
            if (k % 4 == 0) == major {
                let y = ((k as f32) * step - cam.y) * cam.zoom;
                p = p.move_to(0.0, y).line_to(v.size.0, y);
            }
            k += 1;
        }
        p.stroke()
    };
    p = lines(p, false);
    lines(p, true)
}

/// The connectors whose span crosses the view, as soft curves.
fn edges(mut p: Painter, board: &Board, v: &View, c: &Palette) -> Painter {
    let cam = v.camera;
    let seen = cam.visible(v.size);
    p = p
        .stroke_color(c.muted.opacity(0.45))
        .line_width((1.5 * cam.zoom).clamp(1.0, 3.0))
        .line_cap(LineCap::Round)
        .begin_path();
    for &(a, b) in &board.edges {
        let (Some(na), Some(nb)) = (board.get(a), board.get(b)) else {
            continue;
        };
        let (ca, cb) = (na.rect().center(), nb.rect().center());
        if !Rect::from_corners(ca, cb).intersects(&seen) {
            continue;
        }
        let (sa, sb) = (cam.to_screen(ca), cam.to_screen(cb));
        let bend = point(
            px((sa.0 + sb.0) / 2.0),
            px(sa.1.min(sb.1) - 24.0 * cam.zoom),
        );
        p = p
            .move_to(sa.0, sa.1)
            .quadratic_curve_to(bend, point(px(sb.0), px(sb.1)));
    }
    p.stroke()
}

/// A full card: shadow, wash, accent bar, title, body and id.
fn card(mut p: Painter, id: u32, n: &Note, s: Rect, z: f32, c: &Palette) -> Painter {
    let tint = c.tints[n.tint as usize % 5];
    let r = px(10.0 * z);
    p = p
        .shadow(c.shadow, px(12.0 * z), point(px(0.0), px(4.0 * z)))
        .fill_color(c.card)
        .begin_path()
        .round_rect(bounds(s.x, s.y, s.w, s.h), r)
        .fill()
        .shadow(c.shadow.opacity(0.0), px(0.0), point(px(0.0), px(0.0)))
        .fill_color(tint.opacity(0.12))
        .fill()
        .stroke_color(c.border)
        .line_width(1.0)
        .stroke()
        .fill_color(tint)
        .begin_path()
        .round_rect(bounds(s.x, s.y, 5.0 * z, s.h), r)
        .fill();
    let pad = 14.0 * z;
    let title_px = 14.0 * z;
    if title_px < 5.0 {
        return p;
    }
    let body_px = 12.0 * z;
    let room = s.w - 2.0 * pad;
    p = p
        .text_align(CanvasTextAlign::Left)
        .text_baseline(CanvasTextBaseline::Top)
        .font(&format!("600 {title_px:.1}px system-ui"))
        .fill_color(c.foreground)
        .fill_text(&clip(&n.title, room, title_px), s.x + pad, s.y + pad)
        .font(&format!("{body_px:.1}px system-ui"))
        .fill_color(c.muted);
    // The body wraps by words onto at most two lines.
    let per_line = (room / (body_px * 0.56)).floor().max(1.0) as usize;
    let (mut line, mut row) = (String::new(), 0);
    for word in n.body.split(' ') {
        if !line.is_empty() && line.len() + 1 + word.len() > per_line {
            let y = s.y + pad + title_px * 1.6 + row as f32 * body_px * 1.35;
            p = p.fill_text(&clip(&line, room, body_px), s.x + pad, y);
            line.clear();
            row += 1;
            if row == 2 {
                break;
            }
        }
        if !line.is_empty() {
            line.push(' ');
        }
        line.push_str(word);
    }
    if row < 2 && !line.is_empty() {
        let y = s.y + pad + title_px * 1.6 + row as f32 * body_px * 1.35;
        p = p.fill_text(&clip(&line, room, body_px), s.x + pad, y);
    }
    p.text_baseline(CanvasTextBaseline::Bottom)
        .font(&format!("{:.1}px system-ui", 11.0 * z))
        .fill_color(tint)
        .fill_text(&format!("#{}", id + 1), s.x + pad, s.bottom() - pad * 0.7)
}

/// A flat card with its title, for the middle zoom.
fn flat(mut p: Painter, n: &Note, s: Rect, z: f32, c: &Palette) -> Painter {
    let tint = c.tints[n.tint as usize % 5];
    p = p
        .fill_color(c.card)
        .begin_path()
        .round_rect(bounds(s.x, s.y, s.w, s.h), px(8.0 * z))
        .fill()
        .fill_color(tint.opacity(0.3))
        .fill()
        .stroke_color(tint.opacity(0.7))
        .line_width(1.0)
        .stroke();
    let title_px = (22.0 * z).clamp(7.0, 13.0);
    if s.w < 36.0 {
        return p;
    }
    p.text_align(CanvasTextAlign::Left)
        .text_baseline(CanvasTextBaseline::Middle)
        .font(&format!("600 {title_px:.1}px system-ui"))
        .fill_color(c.foreground)
        .fill_text(
            &clip(&n.title, s.w - 8.0, title_px),
            s.x + 4.0,
            s.y + s.h / 2.0,
        )
}

/// The scene and how many notes it drew.
pub(crate) fn scene(board: &Board, v: &View, c: &Palette) -> (Painter, usize) {
    let cam = v.camera;
    let z = cam.zoom;
    let lod = Lod::at(z);
    let mut p = grid(Painter::new(), v, c);
    if lod != Lod::Dots {
        p = edges(p, board, v, c);
    }
    let ids = board.within(&cam.visible(v.size));
    let screen = |n: &Note| {
        let (x, y) = cam.to_screen((n.x, n.y));
        Rect::new(x, y, n.w * z, n.h * z)
    };
    match lod {
        // Marks grouped by tint, so a frame of 20,000 sets five colors.
        Lod::Dots => {
            for tint in 0..5u8 {
                p = p.fill_color(c.tints[tint as usize].opacity(0.85));
                for n in ids.iter().filter_map(|&id| board.get(id)) {
                    if n.tint == tint {
                        let s = screen(n);
                        p = p.fill_rect(s.x, s.y, s.w.max(1.5), s.h.max(1.5));
                    }
                }
            }
        }
        Lod::Titles => {
            for n in ids.iter().filter_map(|&id| board.get(id)) {
                p = flat(p, n, screen(n), z, c);
            }
        }
        Lod::Cards => {
            for &id in &ids {
                if let Some(n) = board.get(id) {
                    p = card(p, id, n, screen(n), z, c);
                }
            }
        }
    }
    p = p.stroke_color(c.ring).line_width(2.0);
    for n in v.selection.iter().filter_map(|&id| board.get(id)) {
        let s = screen(n).inflate(3.0);
        p = p
            .begin_path()
            .round_rect(bounds(s.x, s.y, s.w, s.h), px(10.0 * z + 3.0))
            .stroke();
    }
    if let Some(b) = v.band {
        p = p
            .fill_color(c.ring.opacity(0.08))
            .fill_rect(b.x, b.y, b.w, b.h)
            .line_width(1.0)
            .line_dash(&[px(4.0), px(3.0)])
            .stroke_rect(bounds(b.x, b.y, b.w, b.h))
            .line_dash(&[]);
    }
    (p, ids.len())
}

#[cfg(test)]
mod tests {
    use super::clip;

    #[test]
    fn clip_keeps_short_text_and_ellipsizes_long() {
        assert_eq!(clip("Quiet harbor", 200.0, 14.0), "Quiet harbor");
        let cut = clip("A rather long title for a note", 60.0, 10.0);
        assert!(cut.ends_with('…') && cut.chars().count() <= 10, "{cut}");
    }
}
