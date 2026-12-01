//! The board's canvas and the local user's gestures: a press picks or
//! starts something under the finger, a move previews it, and the release
//! turns it into one op (a drag is one move, not one op per frame).

use nsh_base::theme;
use nsh_core::{Bounds, Points, prelude::*};

use super::super::model::{Change, Field, Item, Kind, ObjId, Shape};
use super::super::session::{Session, Tool};
use super::draw::{Camera, draw};

/// A press that moves less than this is a tap.
const TAP_SLOP: f32 = 4.0;

/// A gesture in progress, in world points.
#[derive(Clone, PartialEq, Debug)]
pub(crate) struct Gesture {
    pub tool: Tool,
    pub start: (f32, f32),
    pub now: (f32, f32),
    pub delta: (f32, f32),
    pub hit: Option<ObjId>,
    pub points: Vec<(f32, f32)>,
    pub moved: bool,
    /// Screen point and camera at the press, for panning.
    screen: (f32, f32),
    camera: (f32, f32),
}

/// The topmost object under a world point.
fn hit(items: &[Item], at: (f32, f32)) -> Option<ObjId> {
    let inside = |i: &Item, pad: f32| {
        at.0 >= i.pos.0 - pad
            && at.0 <= i.pos.0 + i.size.0 + pad
            && at.1 >= i.pos.1 - pad
            && at.1 <= i.pos.1 + i.size.1 + pad
    };
    items.iter().rev().find_map(|i| {
        let over = match i.kind {
            Kind::Note | Kind::Rect => inside(i, 0.0),
            Kind::Stroke => inside(i, 6.0),
            Kind::Ellipse => {
                let (rx, ry) = (i.size.0 / 2.0, i.size.1 / 2.0);
                let (dx, dy) = (at.0 - i.pos.0 - rx, at.1 - i.pos.1 - ry);
                (dx / rx.max(1.0)).powi(2) + (dy / ry.max(1.0)).powi(2) <= 1.0
            }
            Kind::Connector => false,
        };
        over.then_some(i.id)
    })
}

/// A new shape from a drag (or a tap, at the default size) between `a`
/// and `b`.
fn shape_between(kind: Kind, a: (f32, f32), b: (f32, f32), moved: bool) -> Shape {
    let (w, h) = if moved {
        ((a.0 - b.0).abs().max(16.0), (a.1 - b.1).abs().max(16.0))
    } else {
        (120.0, 80.0)
    };
    let pos = if moved {
        (a.0.min(b.0), a.1.min(b.1))
    } else {
        (b.0 - w / 2.0, b.1 - h / 2.0)
    };
    let mut shape = Shape::new(kind, pos, (w, h), 0);
    if kind == Kind::Note {
        shape.color = 4;
        shape.text = "New note".into();
    }
    shape
}

/// A stroke from the pen's world points: placed at their box's corner.
fn stroke_of(points: &[(f32, f32)]) -> Shape {
    let (mut x0, mut y0, mut x1, mut y1) = (f32::MAX, f32::MAX, f32::MIN, f32::MIN);
    for &(x, y) in points {
        (x0, y0, x1, y1) = (x0.min(x), y0.min(y), x1.max(x), y1.max(y));
    }
    let mut shape = Shape::new(Kind::Stroke, (x0, y0), (x1 - x0, y1 - y0), 0);
    shape.points = points.iter().map(|&(x, y)| (x - x0, y - y0)).collect();
    shape
}

/// The release: what the gesture amounts to, as ops on the session.
fn finish(s: &mut Session, g: &Gesture) {
    let items = s.me().items();
    let item = |id: ObjId| items.iter().find(|i| i.id == id);
    match g.tool {
        Tool::Note | Tool::Rect | Tool::Ellipse => {
            let kind = match g.tool {
                Tool::Note => Kind::Note,
                Tool::Rect => Kind::Rect,
                _ => Kind::Ellipse,
            };
            let moved = g.moved && kind != Kind::Note;
            let id = s.act(
                None,
                Change::Create(shape_between(kind, g.start, g.now, moved)),
            );
            s.selected = Some(id);
        }
        Tool::Pen if g.points.len() > 1 => {
            s.act(None, Change::Create(stroke_of(&g.points)));
        }
        Tool::Move if g.moved => {
            if let Some(i) = g.hit.and_then(item) {
                let (x, y) = (i.pos.0 + g.delta.0, i.pos.1 + g.delta.1);
                s.act(Some(i.id), Change::Set(Field::Pos(x, y)));
            }
        }
        Tool::Connect => {
            let to = hit(&items, g.now);
            if let (Some(a), Some(b)) = (g.hit, to)
                && a != b
            {
                let mut shape = Shape::new(Kind::Connector, (0.0, 0.0), (0.0, 0.0), 3);
                shape.ends = Some((a, b));
                s.act(None, Change::Create(shape));
            }
        }
        Tool::Delete if !g.moved => {
            if let Some(id) = g.hit {
                s.act(Some(id), Change::Set(Field::Deleted(true)));
                s.selected = None;
            }
        }
        _ => {}
    }
}

/// The board canvas. Its gesture is the view's; everything else is the
/// session's. `pointer` follows the local cursor in world points, for Live
/// mode to send (nothing tracks it, so a move redraws nothing).
pub(super) fn board(
    session: Signal<Session>,
    pointer: Signal<Option<(f32, f32)>>,
    height: f32,
) -> impl IntoElement {
    let area = signal((0.0_f32, 0.0_f32));
    let gesture = signal(None::<Gesture>);
    let world_at = move |e: &ResponderEvent| {
        let s = (e.location.x.0, e.location.y.0);
        (
            s,
            session.with_untracked(|x| Camera::of(x, area.get_untracked()).to_world(s)),
        )
    };
    canvas(move || {
        let size = area.get();
        gesture.with(|g| session.with(|s| draw(s, size, g.as_ref())))
    })
    .h(px(height))
    .test_id("mu-board")
    .label("Shared board")
    .claim_touches(TouchClaim::on_start())
    .keep_touches(true)
    .on_mouse_move(move |e: &MouseEvent| {
        let s = (e.position.x.0, e.position.y.0);
        let world = session.with_untracked(|x| Camera::of(x, area.get_untracked()).to_world(s));
        pointer.set(Some(world));
    })
    .on_responder_grant(move |e: &ResponderEvent| {
        let (screen, world) = world_at(e);
        pointer.set(Some(world));
        let (tool, under, camera) =
            session.with_untracked(|s| (s.tool, hit(&s.me().items(), world), s.camera));
        if matches!(tool, Tool::Select | Tool::Move) {
            session.update(|s| s.selected = under);
        }
        gesture.set(Some(Gesture {
            tool,
            start: world,
            now: world,
            delta: (0.0, 0.0),
            hit: under,
            points: vec![world],
            moved: false,
            screen,
            camera,
        }));
    })
    .on_responder_move(move |e: &ResponderEvent| {
        let (screen, world) = world_at(e);
        pointer.set(Some(world));
        let Some(mut g) = gesture.get_untracked() else {
            return;
        };
        let (dx, dy) = (screen.0 - g.screen.0, screen.1 - g.screen.1);
        g.moved |= dx.abs() + dy.abs() > TAP_SLOP;
        let pans = match g.tool {
            Tool::Select => true,
            Tool::Move => g.hit.is_none(),
            _ => false,
        };
        if pans {
            let camera = g.camera;
            session.update(|s| {
                s.follow = None;
                s.camera = (camera.0 - dx / s.zoom, camera.1 - dy / s.zoom);
            });
            gesture.set(Some(g));
            return;
        }
        g.delta = (world.0 - g.start.0, world.1 - g.start.1);
        g.now = world;
        if g.tool == Tool::Pen && g.points.last() != Some(&world) {
            g.points.push(world);
        }
        gesture.set(Some(g));
    })
    .on_responder_release(move |_: &ResponderEvent| {
        if let Some(g) = gesture.get_untracked() {
            session.update(|s| finish(s, &g));
        }
        gesture.set(None);
    })
    .on_responder_terminate(move |_: &ResponderEvent| gesture.set(None))
    .on_layout(move |frame: &Bounds<Points>| area.set((frame.size.width.0, frame.size.height.0)))
    .rounded(move || theme().radius)
    .border_1()
    .border_color(move || theme().border)
    .bg(move || theme().muted)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_pen_stroke_is_stored_relative_to_its_box() {
        let s = stroke_of(&[(10.0, 20.0), (30.0, 5.0)]);
        assert_eq!((s.pos, s.size), ((10.0, 5.0), (20.0, 15.0)));
        assert_eq!(s.points, vec![(0.0, 15.0), (20.0, 0.0)]);
    }

    #[test]
    fn a_tap_makes_the_default_size_around_the_point_and_a_drag_its_box() {
        let tapped = shape_between(Kind::Rect, (0.0, 0.0), (0.0, 0.0), false);
        assert_eq!((tapped.pos, tapped.size), ((-60.0, -40.0), (120.0, 80.0)));
        let dragged = shape_between(Kind::Ellipse, (50.0, 40.0), (10.0, 0.0), true);
        assert_eq!((dragged.pos, dragged.size), ((10.0, 0.0), (40.0, 40.0)));
    }

    #[test]
    fn the_hit_test_takes_the_topmost_and_skips_an_ellipse_corner() {
        let mut s = Session::new();
        let a = s.act(
            None,
            Change::Create(shape_between(Kind::Rect, (0.0, 0.0), (0.0, 0.0), false)),
        );
        let b = s.act(
            None,
            Change::Create(shape_between(Kind::Ellipse, (0.0, 0.0), (0.0, 0.0), false)),
        );
        let items = s.me().items();
        assert_eq!(hit(&items, (0.0, 0.0)), Some(b));
        assert_eq!(hit(&items, (-58.0, -38.0)), Some(a));
    }
}
