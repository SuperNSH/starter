//! The camera: world rectangles, the screen ↔ world transform, zoom about
//! a point, fit, the level of detail and the background grid's spacing.
//! Pure math, so every rule here is unit-tested without an engine.

/// The zoom limits: low enough that the 20,000-note field fits a 700 pt
/// tall board (`fit_all_shows_every_note_of_the_largest_field`).
pub(crate) const ZOOM_MIN: f32 = 0.01;
pub(crate) const ZOOM_MAX: f32 = 8.0;

/// A rectangle in world units (or screen points, where a caller says so).
#[derive(Debug, Clone, Copy, PartialEq, Default)]
pub(crate) struct Rect {
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
}

impl Rect {
    pub(crate) fn new(x: f32, y: f32, w: f32, h: f32) -> Self {
        Self { x, y, w, h }
    }

    /// The rectangle spanned by two corners, in any order.
    pub(crate) fn from_corners(a: (f32, f32), b: (f32, f32)) -> Self {
        Self::new(
            a.0.min(b.0),
            a.1.min(b.1),
            (a.0 - b.0).abs(),
            (a.1 - b.1).abs(),
        )
    }

    pub(crate) fn right(&self) -> f32 {
        self.x + self.w
    }

    pub(crate) fn bottom(&self) -> f32 {
        self.y + self.h
    }

    pub(crate) fn center(&self) -> (f32, f32) {
        (self.x + self.w / 2.0, self.y + self.h / 2.0)
    }

    pub(crate) fn contains(&self, p: (f32, f32)) -> bool {
        p.0 >= self.x && p.0 <= self.right() && p.1 >= self.y && p.1 <= self.bottom()
    }

    pub(crate) fn intersects(&self, o: &Rect) -> bool {
        self.x <= o.right() && o.x <= self.right() && self.y <= o.bottom() && o.y <= self.bottom()
    }

    pub(crate) fn union(&self, o: &Rect) -> Rect {
        let (x, y) = (self.x.min(o.x), self.y.min(o.y));
        Rect::new(
            x,
            y,
            self.right().max(o.right()) - x,
            self.bottom().max(o.bottom()) - y,
        )
    }

    pub(crate) fn inflate(&self, by: f32) -> Rect {
        Rect::new(
            self.x - by,
            self.y - by,
            self.w + 2.0 * by,
            self.h + 2.0 * by,
        )
    }
}

/// How much of a note is drawn at the zoom now.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Lod {
    /// A colored mark per note: the field as a density map.
    Dots,
    /// Flat cards with their titles, and the connectors.
    Titles,
    /// Full cards: shadow, accent, title and body.
    Cards,
}

impl Lod {
    pub(crate) fn at(zoom: f32) -> Lod {
        if zoom < 0.22 {
            Lod::Dots
        } else if zoom < 0.6 {
            Lod::Titles
        } else {
            Lod::Cards
        }
    }

    pub(crate) fn name(self) -> &'static str {
        match self {
            Lod::Dots => "dots",
            Lod::Titles => "titles",
            Lod::Cards => "cards",
        }
    }
}

/// The camera: `origin` is the world point at the view's top left, so the
/// visible world is `origin .. origin + size / zoom`.
#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct Camera {
    pub x: f32,
    pub y: f32,
    pub zoom: f32,
}

impl Camera {
    /// The camera that shows `world` at the middle of a `size` view.
    pub(crate) fn centered(world: (f32, f32), zoom: f32, size: (f32, f32)) -> Camera {
        let zoom = zoom.clamp(ZOOM_MIN, ZOOM_MAX);
        Camera {
            x: world.0 - size.0 / 2.0 / zoom,
            y: world.1 - size.1 / 2.0 / zoom,
            zoom,
        }
    }

    pub(crate) fn to_screen(self, w: (f32, f32)) -> (f32, f32) {
        ((w.0 - self.x) * self.zoom, (w.1 - self.y) * self.zoom)
    }

    pub(crate) fn to_world(self, s: (f32, f32)) -> (f32, f32) {
        (s.0 / self.zoom + self.x, s.1 / self.zoom + self.y)
    }

    /// The world point at the middle of a `size` view.
    pub(crate) fn center(&self, size: (f32, f32)) -> (f32, f32) {
        self.to_world((size.0 / 2.0, size.1 / 2.0))
    }

    /// The world a `size` view shows.
    pub(crate) fn visible(&self, size: (f32, f32)) -> Rect {
        Rect::new(self.x, self.y, size.0 / self.zoom, size.1 / self.zoom)
    }

    /// A drag of `d` screen points: the world moves with the finger.
    pub(crate) fn panned(&self, d: (f32, f32)) -> Camera {
        Camera {
            x: self.x - d.0 / self.zoom,
            y: self.y - d.1 / self.zoom,
            ..*self
        }
    }

    /// Zoom by `factor` keeping the world point under screen point `at`
    /// where it is; the zoom clamps to the limits.
    pub(crate) fn zoomed_at(&self, at: (f32, f32), factor: f32) -> Camera {
        let anchor = self.to_world(at);
        let zoom = (self.zoom * factor).clamp(ZOOM_MIN, ZOOM_MAX);
        Camera {
            x: anchor.0 - at.0 / zoom,
            y: anchor.1 - at.1 / zoom,
            zoom,
        }
    }

    /// The camera that fits `world` in a `size` view with `margin` points
    /// around it.
    pub(crate) fn fit(world: Rect, size: (f32, f32), margin: f32) -> Camera {
        let room = (
            (size.0 - 2.0 * margin).max(1.0),
            (size.1 - 2.0 * margin).max(1.0),
        );
        let zoom = (room.0 / world.w.max(1.0)).min(room.1 / world.h.max(1.0));
        Camera::centered(world.center(), zoom, size)
    }

    /// The camera `t` (0..1) of the way from `self` to `to`: the zoom
    /// moves in log space, and dips out mid-way on a long flight so the
    /// path is seen, as a map's fly-to does.
    pub(crate) fn toward(&self, to: &Camera, t: f32, size: (f32, f32)) -> Camera {
        let t = t.clamp(0.0, 1.0);
        let e = t * t * (3.0 - 2.0 * t);
        let (a, b) = (self.center(size), to.center(size));
        let dist = ((b.0 - a.0).powi(2) + (b.1 - a.1).powi(2)).sqrt();
        let span = size.0.max(size.1) / self.zoom.min(to.zoom);
        let dip = 1.0 - 0.6 * (dist / (dist + span)) * (std::f32::consts::PI * t).sin();
        let zoom = (self.zoom.ln() + (to.zoom.ln() - self.zoom.ln()) * e).exp() * dip;
        Camera::centered((a.0 + (b.0 - a.0) * e, a.1 + (b.1 - a.1) * e), zoom, size)
    }
}

/// The background grid's minor spacing in world units at `zoom`: a power
/// of four of 32, picked so the lines stay 24 to 96 points apart.
pub(crate) fn grid_step(zoom: f32) -> f32 {
    let mut step = 32.0_f32;
    while step * zoom < 24.0 {
        step *= 4.0;
    }
    while step * zoom >= 96.0 && step > 2.0 {
        step /= 4.0;
    }
    step
}

#[cfg(test)]
mod tests {
    use super::*;

    fn near(a: f32, b: f32) -> bool {
        (a - b).abs() < 1e-3
    }

    #[test]
    fn screen_and_world_round_trip() {
        let cam = Camera {
            x: -120.0,
            y: 40.0,
            zoom: 2.5,
        };
        let w = cam.to_world((300.0, 200.0));
        let s = cam.to_screen(w);
        assert!(near(s.0, 300.0) && near(s.1, 200.0));
    }

    #[test]
    fn zoom_keeps_the_point_under_the_pointer() {
        let cam = Camera {
            x: 10.0,
            y: 20.0,
            zoom: 1.0,
        };
        let at = (250.0, 90.0);
        let before = cam.to_world(at);
        let after = cam.zoomed_at(at, 3.0);
        let w = after.to_world(at);
        assert!(near(w.0, before.0) && near(w.1, before.1));
        assert!(near(after.zoom, 3.0));
    }

    #[test]
    fn zoom_clamps_to_the_limits() {
        let cam = Camera {
            x: 0.0,
            y: 0.0,
            zoom: 1.0,
        };
        assert!(near(cam.zoomed_at((0.0, 0.0), 100.0).zoom, ZOOM_MAX));
        assert!(near(cam.zoomed_at((0.0, 0.0), 0.0001).zoom, ZOOM_MIN));
    }

    #[test]
    fn a_pan_moves_the_world_with_the_finger() {
        let cam = Camera {
            x: 0.0,
            y: 0.0,
            zoom: 2.0,
        };
        let p = cam.panned((40.0, -20.0));
        // The world point that was at 0,0 on screen is now at 40,-20.
        let s = p.to_screen((0.0, 0.0));
        assert!(near(s.0, 40.0) && near(s.1, -20.0));
    }

    #[test]
    fn fit_shows_the_whole_rect_centered() {
        let world = Rect::new(-500.0, -100.0, 1000.0, 200.0);
        let cam = Camera::fit(world, (800.0, 600.0), 20.0);
        assert!(near(cam.zoom, 760.0 / 1000.0));
        let c = cam.center((800.0, 600.0));
        assert!(near(c.0, 0.0) && near(c.1, 0.0));
        let seen = cam.visible((800.0, 600.0));
        assert!(seen.x <= world.x && seen.right() >= world.right());
    }

    #[test]
    fn a_flight_starts_and_ends_on_its_cameras() {
        let size = (800.0, 600.0);
        let a = Camera::centered((0.0, 0.0), 1.0, size);
        let b = Camera::centered((5000.0, 2000.0), 2.0, size);
        let start = a.toward(&b, 0.0, size);
        let end = a.toward(&b, 1.0, size);
        assert!(near(start.zoom, 1.0) && near(end.zoom, 2.0));
        let c = end.center(size);
        assert!(near(c.0, 5000.0) && near(c.1, 2000.0));
        // Mid-way it zooms out to show the path.
        assert!(a.toward(&b, 0.5, size).zoom < 1.0);
    }

    #[test]
    fn lod_follows_the_zoom() {
        assert_eq!(Lod::at(0.1), Lod::Dots);
        assert_eq!(Lod::at(0.4), Lod::Titles);
        assert_eq!(Lod::at(1.0), Lod::Cards);
    }

    #[test]
    fn the_grid_keeps_its_lines_apart_at_every_zoom() {
        for zoom in [0.02, 0.05, 0.1, 0.3, 1.0, 2.0, 8.0] {
            let gap = grid_step(zoom) * zoom;
            assert!((24.0..96.0).contains(&gap), "zoom {zoom}: {gap}");
        }
        assert!(grid_step(0.1) > grid_step(1.0));
    }

    #[test]
    fn rects_intersect_and_contain() {
        let a = Rect::new(0.0, 0.0, 10.0, 10.0);
        assert!(a.intersects(&Rect::new(5.0, 5.0, 10.0, 10.0)));
        assert!(!a.intersects(&Rect::new(11.0, 0.0, 2.0, 2.0)));
        assert!(a.contains((10.0, 0.0)) && !a.contains((10.1, 0.0)));
        assert_eq!(
            Rect::from_corners((4.0, 9.0), (1.0, 2.0)),
            Rect::new(1.0, 2.0, 3.0, 7.0)
        );
        assert_eq!(
            a.union(&Rect::new(20.0, -5.0, 1.0, 1.0)),
            Rect::new(0.0, -5.0, 21.0, 15.0)
        );
    }
}
