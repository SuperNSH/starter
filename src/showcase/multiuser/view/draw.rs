//! Painting the board: the world grid, the objects in paint order, the
//! gesture in progress, the selection and the peers' cursors, all mapped
//! through the camera.

use nsh_base::theme;
use nsh_core::{
    Bounds,
    canvas::{CanvasTextAlign, CanvasTextBaseline, LineCap, LineJoin},
    prelude::*,
};

use super::super::model::{Item, Kind};
use super::super::session::{NAMES, Session, Tool};
use super::board::Gesture;
use super::{object_tint, peer_tint};

/// The world grid's spacing.
const GRID: f32 = 40.0;

/// The camera: world to screen and back.
#[derive(Clone, Copy, PartialEq, Debug)]
pub(super) struct Camera {
    pub center: (f32, f32),
    pub zoom: f32,
    pub size: (f32, f32),
}

impl Camera {
    pub fn of(session: &Session, size: (f32, f32)) -> Self {
        Self {
            center: session.camera,
            zoom: session.zoom,
            size,
        }
    }

    pub fn to_screen(self, p: (f32, f32)) -> (f32, f32) {
        (
            (p.0 - self.center.0) * self.zoom + self.size.0 / 2.0,
            (p.1 - self.center.1) * self.zoom + self.size.1 / 2.0,
        )
    }

    pub fn to_world(self, s: (f32, f32)) -> (f32, f32) {
        (
            (s.0 - self.size.0 / 2.0) / self.zoom + self.center.0,
            (s.1 - self.size.1 / 2.0) / self.zoom + self.center.1,
        )
    }

    fn rect(self, pos: (f32, f32), extent: (f32, f32)) -> Bounds<Points> {
        let (x, y) = self.to_screen(pos);
        Bounds::new(
            point(px(x), px(y)),
            size(px(extent.0 * self.zoom), px(extent.1 * self.zoom)),
        )
    }
}

fn center(i: &Item) -> (f32, f32) {
    (i.pos.0 + i.size.0 / 2.0, i.pos.1 + i.size.1 / 2.0)
}

/// Where the segment from `i`'s center toward `from` leaves its box.
fn edge_toward(i: &Item, from: (f32, f32)) -> (f32, f32) {
    let c = center(i);
    let (dx, dy) = (from.0 - c.0, from.1 - c.1);
    let (hw, hh) = (i.size.0 / 2.0, i.size.1 / 2.0);
    let scale = (hw / dx.abs().max(0.001))
        .min(hh / dy.abs().max(0.001))
        .min(1.0);
    (c.0 + dx * scale, c.1 + dy * scale)
}

/// The board, `area` points big, with `gesture` drawn over it.
pub(super) fn draw(session: &Session, area: (f32, f32), gesture: Option<&Gesture>) -> Painter {
    let cam = Camera::of(session, area);
    let t = theme();
    let (fg, muted_fg, border, card) = (
        color(t.foreground),
        color(t.muted_foreground),
        color(t.border),
        color(t.card),
    );
    let mut p = Painter::new().fill_color(border);
    if area.0 <= 0.0 {
        return p;
    }
    let (w0, h0) = cam.to_world((0.0, 0.0));
    let (w1, h1) = cam.to_world(area);
    let mut gx = (w0 / GRID).floor() * GRID;
    while gx <= w1 {
        let mut gy = (h0 / GRID).floor() * GRID;
        while gy <= h1 {
            let (sx, sy) = cam.to_screen((gx, gy));
            p = p.fill_rect(sx - 1.0, sy - 1.0, 2.0, 2.0);
            gy += GRID;
        }
        gx += GRID;
    }
    let mut items = session.me().items();
    // A move in progress shows the object where the finger has it.
    if let Some(g) = gesture
        && g.tool == Tool::Move
        && let Some(id) = g.hit
        && let Some(item) = items.iter_mut().find(|i| i.id == id)
    {
        item.pos = (item.pos.0 + g.delta.0, item.pos.1 + g.delta.1);
    }
    // Connectors first, so the shapes sit on their ends.
    for item in items.iter().filter(|i| i.kind == Kind::Connector) {
        let Some((a, b)) = item.ends else { continue };
        let (Some(a), Some(b)) = (
            items.iter().find(|i| i.id == a),
            items.iter().find(|i| i.id == b),
        ) else {
            continue;
        };
        let tint = color(object_tint(item.color));
        let from = cam.to_screen(edge_toward(a, center(b)));
        let to = cam.to_screen(edge_toward(b, center(a)));
        p = arrow(p.stroke_color(tint).fill_color(tint), from, to, 2.0);
    }
    for item in items.iter().filter(|i| i.kind != Kind::Connector) {
        let tint = color(object_tint(item.color));
        let r = cam.rect(item.pos, item.size);
        p = match item.kind {
            Kind::Note => p
                .fill_color(card)
                .begin_path()
                .round_rect(r, px(6.0 * cam.zoom))
                .fill()
                .fill_color(tint.opacity(0.28))
                .stroke_color(tint)
                .line_width(1.5)
                .begin_path()
                .round_rect(r, px(6.0 * cam.zoom))
                .fill()
                .stroke()
                .font(&format!("{}px system-ui", (13.0 * cam.zoom).max(7.0)))
                .text_align(CanvasTextAlign::Center)
                .text_baseline(CanvasTextBaseline::Middle)
                .fill_color(fg)
                .fill_text_max_width(
                    &item.text,
                    r.origin.x.0 + r.size.width.0 / 2.0,
                    r.origin.y.0 + r.size.height.0 / 2.0,
                    px(r.size.width.0 - 8.0),
                ),
            Kind::Rect => p
                .fill_color(tint.opacity(0.16))
                .stroke_color(tint)
                .line_width(2.0)
                .begin_path()
                .rect(r)
                .fill()
                .stroke(),
            Kind::Ellipse => {
                let c = cam.to_screen(center(item));
                p.fill_color(tint.opacity(0.16))
                    .stroke_color(tint)
                    .line_width(2.0)
                    .begin_path()
                    .ellipse(
                        point(px(c.0), px(c.1)),
                        size(px(r.size.width.0 / 2.0), px(r.size.height.0 / 2.0)),
                        Radians(0.0),
                        Radians(0.0),
                        Radians(std::f32::consts::TAU),
                        false,
                    )
                    .fill()
                    .stroke()
            }
            _ => {
                // Points keep their drawn box; a resize scales them to the size.
                let (mx, my) = item
                    .points
                    .iter()
                    .fold((1.0_f32, 1.0_f32), |m, q| (m.0.max(q.0), m.1.max(q.1)));
                let (sx, sy) = (item.size.0 / mx, item.size.1 / my);
                let at =
                    |q: &(f32, f32)| cam.to_screen((item.pos.0 + q.0 * sx, item.pos.1 + q.1 * sy));
                polyline(
                    p.stroke_color(tint),
                    item.points.iter().map(at),
                    3.0 * cam.zoom,
                )
            }
        };
        if session.selected == Some(item.id) {
            let ring = cam.rect(
                (item.pos.0 - 5.0 / cam.zoom, item.pos.1 - 5.0 / cam.zoom),
                (item.size.0 + 10.0 / cam.zoom, item.size.1 + 10.0 / cam.zoom),
            );
            p = p
                .stroke_color(color(t.primary))
                .line_width(1.5)
                .line_dash(&[px(5.0), px(4.0)])
                .begin_path()
                .rect(ring)
                .stroke()
                .line_dash(&[]);
        }
    }
    if let Some(g) = gesture {
        p = preview(p, &items, g, cam, color(t.primary), muted_fg);
    }
    let bg = color(t.background);
    for (peer, cursor) in session.cursors.iter().enumerate().skip(1) {
        if let Some(world) = cursor {
            let tint = color(peer_tint(peer as u8));
            p = pointer(p, cam.to_screen(*world), tint, bg, NAMES[peer]);
        }
    }
    for remote in &session.link.remotes {
        if let Some(world) = remote.cursor {
            let tint = color(peer_tint(remote.peer.color));
            p = pointer(p, cam.to_screen(world), tint, bg, &remote.peer.name);
        }
    }
    p
}

/// What the local user's gesture will make, drawn before it is an op.
/// A peer's cursor at screen point `s`: an arrow and their name.
fn pointer(p: Painter, s: (f32, f32), tint: Hsla, bg: Hsla, label: &str) -> Painter {
    let p = p
        .fill_color(tint)
        .begin_path()
        .move_to(s.0, s.1)
        .line_to(s.0 + 4.0, s.1 + 15.0)
        .line_to(s.0 + 7.5, s.1 + 9.0)
        .line_to(s.0 + 14.0, s.1 + 8.0)
        .close_path()
        .fill();
    let width = 10.0 + label.chars().count() as f32 * 7.0;
    let pill = Bounds::new(
        point(px(s.0 + 10.0), px(s.1 + 14.0)),
        size(px(width), px(18.0)),
    );
    p.begin_path()
        .round_rect(pill, px(9.0))
        .fill()
        .font("11px system-ui")
        .text_align(CanvasTextAlign::Left)
        .text_baseline(CanvasTextBaseline::Middle)
        .fill_color(bg)
        .fill_text(label, s.0 + 15.0, s.1 + 23.0)
}

fn preview(
    p: Painter,
    items: &[Item],
    g: &Gesture,
    cam: Camera,
    accent: Hsla,
    muted: Hsla,
) -> Painter {
    match g.tool {
        Tool::Pen => polyline(
            p.stroke_color(accent),
            g.points.iter().map(|q| cam.to_screen(*q)),
            3.0 * cam.zoom,
        ),
        Tool::Rect | Tool::Ellipse if g.moved => {
            let (a, b) = (cam.to_screen(g.start), cam.to_screen(g.now));
            let r = Bounds::new(
                point(px(a.0.min(b.0)), px(a.1.min(b.1))),
                size(px((a.0 - b.0).abs()), px((a.1 - b.1).abs())),
            );
            p.stroke_color(muted)
                .line_width(1.5)
                .line_dash(&[px(4.0), px(4.0)])
                .begin_path()
                .rect(r)
                .stroke()
                .line_dash(&[])
        }
        Tool::Connect => match g.hit.and_then(|id| items.iter().find(|i| i.id == id)) {
            Some(from) => arrow(
                p.stroke_color(accent).fill_color(accent),
                cam.to_screen(center(from)),
                cam.to_screen(g.now),
                1.5,
            ),
            None => p,
        },
        _ => p,
    }
}

fn polyline(p: Painter, points: impl Iterator<Item = (f32, f32)>, width: f32) -> Painter {
    let mut p = p
        .line_width(width.max(1.0))
        .line_cap(LineCap::Round)
        .line_join(LineJoin::Round)
        .begin_path();
    for (k, (x, y)) in points.enumerate() {
        p = if k == 0 {
            p.move_to(x, y)
        } else {
            p.line_to(x, y)
        };
    }
    p.stroke()
}

/// A line from `from` to `to` with a head at `to`.
fn arrow(p: Painter, from: (f32, f32), to: (f32, f32), width: f32) -> Painter {
    let angle = (to.1 - from.1).atan2(to.0 - from.0);
    let head = |turn: f32| {
        (
            to.0 - 10.0 * (angle + turn).cos(),
            to.1 - 10.0 * (angle + turn).sin(),
        )
    };
    let (l, r) = (head(0.45), head(-0.45));
    p.line_width(width)
        .begin_path()
        .move_to(from.0, from.1)
        .line_to(to.0, to.1)
        .stroke()
        .begin_path()
        .move_to(to.0, to.1)
        .line_to(l.0, l.1)
        .line_to(r.0, r.1)
        .close_path()
        .fill()
}
