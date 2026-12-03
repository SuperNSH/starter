use std::time::Duration;

use nsh_core::{
    prelude::*,
    time::{self, Instant},
};

use super::content::{Board, Rng, SIZES};
use super::viewport::{Camera, Rect};

pub(crate) const HOME_ZOOM: f32 = 0.64;
pub(crate) const ZOOM_STEP: f32 = 1.25;
const FLIGHT: Duration = Duration::from_millis(700);
const FRAME: Duration = Duration::from_millis(16);
const ARROW_PAN: f32 = 80.0;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(crate) enum Tool {
    Pan,
    Select,
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct Flight {
    from: Camera,
    to: Camera,
    start: Instant,
}

#[derive(Clone, Copy)]
pub(crate) struct Stage {
    pub board: Signal<Board>,
    pub size_ix: Signal<usize>,
    pub camera: Signal<Camera>,
    pub view: Signal<(f32, f32)>,
    pub selection: Signal<Vec<u32>>,
    pub band: Signal<Option<Rect>>,
    pub tool: Signal<Tool>,
    pub hud: Signal<bool>,
    flight: Signal<Option<Flight>>,
    rng: Stored<Rng>,
    cluster: Stored<usize>,
}

impl Stage {
    pub(crate) fn new() -> Stage {
        let board = signal_with(Board::generate(SIZES[1]), SignalEquals::Never);
        let stage = Stage {
            board,
            size_ix: signal(1),
            camera: signal(Camera {
                x: 0.0,
                y: 0.0,
                zoom: HOME_ZOOM,
            }),
            view: signal((0.0, 0.0)),
            selection: signal(Vec::new()),
            band: signal(None),
            tool: signal(Tool::Pan),
            hud: signal(cfg!(debug_assertions)),
            flight: signal(None),
            rng: stored(Rng::new(7)),
            cluster: stored(0),
        };
        effect(move || {
            if stage.flight.with(Option::is_some) {
                set_interval(FRAME, move || stage.step_flight());
            }
        });
        stage
    }

    pub(crate) fn resize(&self, size: (f32, f32)) {
        let old = self.view.get_untracked();
        if old == size {
            return;
        }
        let cam = self.camera.get_untracked();
        let center = cam.center(old);
        batch(|| {
            self.view.set(size);
            self.camera.set(Camera::centered(center, cam.zoom, size));
        });
    }

    pub(crate) fn set_camera(&self, cam: Camera) {
        batch(|| {
            self.flight.set(None);
            self.camera.set(cam);
        });
    }

    pub(crate) fn pan_by(&self, d: (f32, f32)) {
        self.set_camera(self.camera.get_untracked().panned(d));
    }

    pub(crate) fn zoom_at(&self, at: (f32, f32), factor: f32) {
        self.set_camera(self.camera.get_untracked().zoomed_at(at, factor));
    }

    pub(crate) fn zoom_by(&self, factor: f32) {
        let v = self.view.get_untracked();
        self.zoom_at((v.0 / 2.0, v.1 / 2.0), factor);
    }

    pub(crate) fn reset(&self) {
        let v = self.view.get_untracked();
        self.fly_to(Camera::centered((0.0, 0.0), HOME_ZOOM, v));
    }

    pub(crate) fn fit(&self) {
        let v = self.view.get_untracked();
        if let Some(all) = self.board.with_untracked(Board::bounds) {
            self.fly_to(Camera::fit(all, v, 32.0));
        }
    }

    pub(crate) fn set_size(&self, ix: usize) {
        if self.size_ix.get_untracked() == ix {
            return;
        }
        let v = self.view.get_untracked();
        batch(|| {
            self.size_ix.set(ix);
            self.board.set(Board::generate(SIZES[ix]));
            self.selection.set(Vec::new());
            self.cluster.replace(0);
            self.set_camera(Camera::centered((0.0, 0.0), HOME_ZOOM, v));
        });
    }

    pub(crate) fn tap(&self, w: (f32, f32), shift: bool) {
        let hit = self.board.with_untracked(|b| b.hit(w));
        self.selection.update(|sel| match (hit, shift) {
            (Some(id), true) => {
                if let Some(at) = sel.iter().position(|&s| s == id) {
                    sel.remove(at);
                } else {
                    sel.push(id);
                }
            }
            (Some(id), false) => *sel = vec![id],
            (None, true) => {}
            (None, false) => sel.clear(),
        });
    }

    pub(crate) fn select_band(&self, band: Rect, add: bool) {
        let cam = self.camera.get_untracked();
        let world = Rect::from_corners(
            cam.to_world((band.x, band.y)),
            cam.to_world((band.right(), band.bottom())),
        );
        let found = self.board.with_untracked(|b| b.within(&world));
        self.selection.update(|sel| {
            if !add {
                sel.clear();
            }
            let mut had: std::collections::HashSet<u32> = sel.iter().copied().collect();
            sel.extend(found.into_iter().filter(|id| had.insert(*id)));
        });
    }

    pub(crate) fn move_selection(&self, d: (f32, f32)) {
        let z = self.camera.get_untracked().zoom;
        let ids = self.selection.get_untracked();
        self.board.update(|b| {
            for &id in &ids {
                b.translate(id, (d.0 / z, d.1 / z));
            }
        });
    }

    pub(crate) fn delete_selection(&self) {
        let ids = self.selection.get_untracked();
        if ids.is_empty() {
            return;
        }
        batch(|| {
            self.board.update(|b| b.delete(&ids));
            self.selection.set(Vec::new());
        });
    }

    pub(crate) fn add_at(&self, w: (f32, f32)) {
        batch(|| {
            let mut id = 0;
            self.board.update(|b| id = b.add(w));
            self.selection.set(vec![id]);
        });
    }

    pub(crate) fn add_centered(&self) {
        let (cam, v) = (self.camera.get_untracked(), self.view.get_untracked());
        self.add_at(cam.center(v));
    }

    pub(crate) fn rename_selected(&self, title: &str) {
        if let [id] = self.selection.get_untracked()[..] {
            self.board.update(|b| b.rename(id, title));
        }
    }

    pub(crate) fn fly_to_random(&self) {
        let (count, v) = (
            self.board.with_untracked(Board::len),
            self.view.get_untracked(),
        );
        if count == 0 {
            return;
        }
        let nth = self.rng.with(|r| r.below(count));
        let target = self
            .board
            .with_untracked(|b| b.iter().nth(nth).map(|(_, n)| n.rect().center()));
        if let Some(c) = target {
            self.fly_to(Camera::centered(c, HOME_ZOOM, v));
        }
    }

    pub(crate) fn next_cluster(&self) {
        let v = self.view.get_untracked();
        let rect = self.board.with_untracked(|b| {
            let n = b.clusters.len();
            (0..n).find_map(|_| {
                let at = self.cluster.with(|c| {
                    let at = *c % n;
                    *c = at + 1;
                    at
                });
                b.cluster_bounds(at)
            })
        });
        if let Some(r) = rect {
            self.fly_to(Camera::fit(r, v, 48.0));
        }
    }

    pub(crate) fn fly_to(&self, to: Camera) {
        if reduce_motion() {
            self.set_camera(to);
            return;
        }
        let from = self.camera.get_untracked();
        self.flight.set(Some(Flight {
            from,
            to,
            start: time::now(),
        }));
    }

    pub(crate) fn flying(&self) -> bool {
        self.flight.with(Option::is_some)
    }

    fn step_flight(&self) {
        let Some(f) = self.flight.get_untracked() else {
            return;
        };
        let t = time::now().saturating_duration_since(f.start).as_secs_f32() / FLIGHT.as_secs_f32();
        let v = self.view.get_untracked();
        batch(|| {
            if t >= 1.0 {
                self.camera.set(f.to);
                self.flight.set(None);
            } else {
                self.camera.set(f.from.toward(&f.to, t, v));
            }
        });
    }

    pub(crate) fn key(&self, key: &str) -> bool {
        match key {
            "+" | "=" => self.zoom_by(ZOOM_STEP),
            "-" | "_" => self.zoom_by(1.0 / ZOOM_STEP),
            "0" => self.reset(),
            "f" => self.fit(),
            "ArrowLeft" => self.pan_by((ARROW_PAN, 0.0)),
            "ArrowRight" => self.pan_by((-ARROW_PAN, 0.0)),
            "ArrowUp" => self.pan_by((0.0, ARROW_PAN)),
            "ArrowDown" => self.pan_by((0.0, -ARROW_PAN)),
            "Delete" | "Backspace" => self.delete_selection(),
            "Escape" => self.selection.set(Vec::new()),
            _ => return false,
        }
        true
    }
}
