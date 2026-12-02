//! The minimap: the field's density binned over its bounds, the live
//! viewport rectangle on top, and a press or drag on it that moves the
//! camera there.

use nsh_base::theme;
use nsh_core::{Bounds, prelude::*};

use super::content::Board;
use super::draw::Palette;
use super::state::Stage;
use super::viewport::{Camera, Rect};

/// The density grid's columns and rows.
const COLS: usize = 48;
const ROWS: usize = 32;
/// The inset of the map inside its frame, in points.
const INSET: f32 = 6.0;

/// Note counts per bin over `world`.
#[derive(Debug, Clone, PartialEq, Default)]
pub(crate) struct Density {
    world: Rect,
    counts: Vec<u32>,
    max: u32,
}

impl Density {
    pub(crate) fn of(board: &Board) -> Density {
        let Some(world) = board.bounds() else {
            return Density::default();
        };
        let mut counts = vec![0_u32; COLS * ROWS];
        for (_, n) in board.iter() {
            let (cx, cy) = n.rect().center();
            let col = (((cx - world.x) / world.w * COLS as f32) as usize).min(COLS - 1);
            let row = (((cy - world.y) / world.h * ROWS as f32) as usize).min(ROWS - 1);
            counts[row * COLS + col] += 1;
        }
        let max = counts.iter().copied().max().unwrap_or(0);
        Density { world, counts, max }
    }
}

/// How the map places the world in its frame: uniform scale, centered.
#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct Projection {
    world: Rect,
    scale: f32,
    offset: (f32, f32),
}

impl Projection {
    pub(crate) fn new(world: Rect, frame: (f32, f32)) -> Projection {
        let room = (frame.0 - 2.0 * INSET, frame.1 - 2.0 * INSET);
        let scale = (room.0 / world.w.max(1.0)).min(room.1 / world.h.max(1.0));
        let offset = (
            INSET + (room.0 - world.w * scale) / 2.0,
            INSET + (room.1 - world.h * scale) / 2.0,
        );
        Projection {
            world,
            scale,
            offset,
        }
    }

    pub(crate) fn project(&self, w: (f32, f32)) -> (f32, f32) {
        (
            self.offset.0 + (w.0 - self.world.x) * self.scale,
            self.offset.1 + (w.1 - self.world.y) * self.scale,
        )
    }

    pub(crate) fn unproject(&self, m: (f32, f32)) -> (f32, f32) {
        (
            (m.0 - self.offset.0) / self.scale + self.world.x,
            (m.1 - self.offset.1) / self.scale + self.world.y,
        )
    }
}

/// The map's world: the field and the view, so the view rectangle stays
/// on the map however far the camera wanders.
fn projection(d: &Density, cam: Camera, view: (f32, f32), frame: (f32, f32)) -> Projection {
    let seen = cam.visible(view);
    let world = if d.counts.is_empty() {
        seen
    } else {
        d.world.union(&seen)
    };
    Projection::new(world, frame)
}

fn paint(d: &Density, cam: Camera, view: (f32, f32), frame: (f32, f32)) -> Painter {
    let c = Palette::now();
    let proj = projection(d, cam, view, frame);
    let mut p = Painter::new();
    if d.max > 0 {
        let (bw, bh) = (d.world.w / COLS as f32, d.world.h / ROWS as f32);
        for (i, &n) in d.counts.iter().enumerate().filter(|(_, n)| **n > 0) {
            let (col, row) = ((i % COLS) as f32, (i / COLS) as f32);
            let a = proj.project((d.world.x + col * bw, d.world.y + row * bh));
            let alpha = 0.2 + 0.8 * (n as f32 / d.max as f32).sqrt();
            p = p.fill_color(c.tints[0].opacity(alpha)).fill_rect(
                a.0,
                a.1,
                (bw * proj.scale).max(1.0),
                (bh * proj.scale).max(1.0),
            );
        }
    }
    let seen = cam.visible(view);
    let (a, b) = (
        proj.project((seen.x, seen.y)),
        proj.project((seen.right(), seen.bottom())),
    );
    let r = Bounds::new(
        point(px(a.0), px(a.1)),
        size(px((b.0 - a.0).max(3.0)), px((b.1 - a.1).max(3.0))),
    );
    p.fill_color(c.foreground.opacity(0.08))
        .begin_path()
        .rect(r)
        .fill()
        .stroke_color(c.foreground)
        .line_width(1.5)
        .stroke()
}

/// The minimap, `frame` points large.
pub(crate) fn minimap(stage: Stage, frame: (f32, f32)) -> impl IntoElement {
    // Every note is read, so a rename (which moves nothing) must not rerun it.
    let layout = computed(move || stage.board.with(|b| b.layout));
    let density = computed(move || {
        layout.get();
        stage.board.with_untracked(Density::of)
    });
    // The camera centers on the world point under `m`, at its zoom.
    let jump = move |m: (f32, f32)| {
        let (cam, view) = (stage.camera.get_untracked(), stage.view.get_untracked());
        let proj = density.with_untracked(|d| projection(d, cam, view, frame));
        stage.set_camera(Camera::centered(proj.unproject(m), cam.zoom, view));
    };
    canvas(move || density.with(|d| paint(d, stage.camera.get(), stage.view.get(), frame)))
        .test_id("ic-minimap")
        .label("Minimap")
        .w(px(frame.0))
        .h(px(frame.1))
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().card.opacity(0.94))
        .shadow_md()
        .claim_touches(TouchClaim::on_start())
        .keep_touches(true)
        .on_press(move |e: &PressEvent| jump((e.position.x.0, e.position.y.0)))
        .on_responder_grant(move |e: &ResponderEvent| jump((e.location.x.0, e.location.y.0)))
        .on_responder_move(move |e: &ResponderEvent| jump((e.location.x.0, e.location.y.0)))
}

/// A frame size by width class: phones get a smaller map.
pub(crate) fn frame_for(width: f32) -> (f32, f32) {
    if width < 600.0 {
        (132.0, 88.0)
    } else {
        (192.0, 128.0)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn projection_round_trips_and_fits_the_frame() {
        let proj = Projection::new(Rect::new(-1000.0, -500.0, 4000.0, 1000.0), (200.0, 120.0));
        let m = proj.project((1500.0, 250.0));
        let w = proj.unproject(m);
        assert!((w.0 - 1500.0).abs() < 0.01 && (w.1 - 250.0).abs() < 0.01);
        let (tl, br) = (
            proj.project((-1000.0, -500.0)),
            proj.project((3000.0, 500.0)),
        );
        assert!(tl.0 >= INSET - 0.01 && br.0 <= 200.0 - INSET + 0.01);
        assert!(tl.1 >= 0.0 && br.1 <= 120.0);
    }

    #[test]
    fn density_counts_every_note_once() {
        let board = Board::generate(1_000);
        let d = Density::of(&board);
        assert_eq!(d.counts.iter().sum::<u32>(), 1_000);
        assert!(d.max > 0);
    }

    #[test]
    fn the_map_world_grows_to_hold_a_far_view() {
        let board = Board::generate(1_000);
        let d = Density::of(&board);
        let cam = Camera::centered((1e6, 1e6), 1.0, (800.0, 600.0));
        let proj = projection(&d, cam, (800.0, 600.0), (192.0, 128.0));
        let m = proj.project((1e6, 1e6));
        assert!(m.0 <= 192.0 && m.1 <= 128.0);
    }
}
