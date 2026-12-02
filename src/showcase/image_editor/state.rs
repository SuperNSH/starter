//! The editor's state: the history (which holds the document), the stroke
//! being drawn, the tool and its settings, the adjustments, and the view
//! (zoom, pan). One `Editor` of signals is made per page and copied into
//! every closure that needs it.

use std::sync::Arc;

use nsh_base::theme;
use nsh_core::prelude::*;

use super::{
    doc::{Image, Rect},
    filters::{self, Adjust},
    history::{History, LIMIT},
    paint::{self, Pt},
    widgets::{tool_label, tr},
};
use rust_i18n::t;

/// The generated picture's size.
pub(crate) const SAMPLE: (u32, u32) = (240, 160);

/// The longest side an opened image keeps.
pub(crate) const OPEN_MAX: u32 = 800;

#[derive(Clone, Copy, PartialEq, Debug)]
pub(crate) enum Tool {
    Brush,
    Eraser,
    Line,
    Rect,
    Ellipse,
    Fill,
    Crop,
    Pan,
}

impl Tool {
    pub const ALL: [Tool; 8] = [
        Tool::Brush,
        Tool::Eraser,
        Tool::Line,
        Tool::Rect,
        Tool::Ellipse,
        Tool::Fill,
        Tool::Crop,
        Tool::Pan,
    ];

    pub fn name(self) -> &'static str {
        match self {
            Tool::Brush => "Brush",
            Tool::Eraser => "Eraser",
            Tool::Line => "Line",
            Tool::Rect => "Rectangle",
            Tool::Ellipse => "Ellipse",
            Tool::Fill => "Fill",
            Tool::Crop => "Crop",
            Tool::Pan => "Pan",
        }
    }

    /// Whether a drag spans two corners (previewed, then drawn on release).
    pub fn spans(self) -> bool {
        matches!(self, Tool::Line | Tool::Rect | Tool::Ellipse | Tool::Crop)
    }
}

/// The swatches' colors, from the theme: the palette follows the app's.
pub(crate) const SWATCHES: usize = 8;

pub(crate) fn swatch_color(i: usize) -> Hsla {
    let t = theme();
    let token = [
        t.foreground,
        t.background,
        t.chart_1,
        t.chart_2,
        t.chart_3,
        t.chart_4,
        t.chart_5,
        t.destructive,
    ][i % SWATCHES];
    color(token)
}

fn rgba8(c: Hsla) -> [u8; 4] {
    let c = Rgba::from(c);
    [c.r, c.g, c.b, c.a].map(|v| (v * 255.0).round().clamp(0.0, 255.0) as u8)
}

/// A drag in progress: where it began and where it is, in document pixels,
/// and its last spot on screen (for panning).
#[derive(Clone, Copy, PartialEq, Debug)]
pub(crate) struct Drag {
    pub start: Pt,
    pub now: Pt,
    pub screen: Pt,
}

#[derive(Clone, Copy)]
pub(crate) struct Editor {
    pub history: Signal<History>,
    /// The document with the stroke being drawn, until it is committed.
    pub working: Signal<Option<Arc<Image>>>,
    pub tool: Signal<Tool>,
    pub swatch: Signal<usize>,
    pub size: Signal<f64>,
    pub brightness: Signal<f64>,
    pub contrast: Signal<f64>,
    pub saturation: Signal<f64>,
    pub blur: Signal<f64>,
    pub grayscale: Signal<bool>,
    pub sepia: Signal<bool>,
    pub invert: Signal<bool>,
    /// Shows the document without the adjustments.
    pub before: Signal<bool>,
    pub zoom: Signal<f32>,
    /// Where the document's top left corner sits in the stage, in points.
    pub pan: Signal<Pt>,
    pub stage: Signal<Pt>,
    pub drag: Signal<Option<Drag>>,
    /// The crop rectangle waiting for Apply.
    pub crop: Signal<Option<Rect>>,
    pub status: Signal<String>,
    /// The adjustments the stage shows: the controls once they rest.
    pub settled: Signal<Adjust>,
    /// The pixels the stage shows, patched box by box while a stroke runs.
    pub shown: Signal<Arc<Image>>,
}

impl Editor {
    pub fn new() -> Editor {
        let image = Image::sample(SAMPLE.0, SAMPLE.1);
        let history = History::new(tr("image_editor.step.generated"), image, LIMIT);
        Editor {
            shown: signal(history.current()),
            settled: signal(Adjust::default()),
            history: signal(history),
            working: signal(None),
            tool: signal(Tool::Brush),
            swatch: signal(2),
            size: signal(6.0),
            brightness: signal(0.0),
            contrast: signal(0.0),
            saturation: signal(0.0),
            blur: signal(0.0),
            grayscale: signal(false),
            sepia: signal(false),
            invert: signal(false),
            before: signal(false),
            zoom: signal(1.0),
            pan: signal((0.0, 0.0)),
            stage: signal((0.0, 0.0)),
            drag: signal(None),
            crop: signal(None),
            status: signal(tr("image_editor.status.generated")),
        }
    }

    pub fn adjust(&self) -> Adjust {
        Adjust {
            brightness: self.brightness.get() as i32,
            contrast: self.contrast.get() as i32,
            saturation: self.saturation.get() as i32,
            blur: self.blur.get() as u32,
            grayscale: self.grayscale.get(),
            sepia: self.sepia.get(),
            invert: self.invert.get(),
        }
    }

    /// Sets the sliders and switches to `a`.
    pub fn set_controls(&self, a: Adjust) {
        self.brightness.set(a.brightness as f64);
        self.contrast.set(a.contrast as f64);
        self.saturation.set(a.saturation as f64);
        self.blur.set(a.blur as f64);
        self.grayscale.set(a.grayscale);
        self.sepia.set(a.sepia);
        self.invert.set(a.invert);
    }

    pub fn reset_adjust(&self) {
        self.set_controls(Adjust::default());
    }

    /// The committed document.
    pub fn current(&self) -> Arc<Image> {
        self.history.with(|h| h.current())
    }

    /// The document as drawn: with the stroke in progress.
    pub fn document(&self) -> Arc<Image> {
        self.working.get().unwrap_or_else(|| self.current())
    }

    /// The adjustments to draw with, `None` when the stage shows the
    /// document as it is.
    fn showing(&self) -> Option<Adjust> {
        let a = self.settled.get_untracked();
        (!self.before.get_untracked() && !a.is_identity()).then_some(a)
    }

    /// Recomputes every shown pixel: once per step or settled change.
    pub fn redraw(&self) {
        let doc = untracked(|| self.document());
        self.shown.set(match self.showing() {
            Some(a) => Arc::new(filters::apply(&doc, &a)),
            None => doc,
        });
    }

    /// Recomputes the shown pixels inside the box a stroke just touched.
    fn redraw_box(&self, from: Pt, to: Pt) {
        let (Some(a), Some(work)) = (self.showing(), self.working.get_untracked()) else {
            return self.redraw();
        };
        let r = self.width() / 2.0 + 1.0;
        let span = |lo: f32, hi: f32, max: u32| {
            let clamp = |v: f32| v.clamp(0.0, max as f32) as u32;
            (clamp((lo - r).floor()), clamp((hi + r).ceil() + 1.0))
        };
        let (x0, x1) = span(from.0.min(to.0), from.0.max(to.0), work.w);
        let (y0, y1) = span(from.1.min(to.1), from.1.max(to.1), work.h);
        let fits = self
            .shown
            .with_untracked(|s| (s.w, s.h) == (work.w, work.h));
        if !fits {
            return self.redraw();
        }
        if x1 > x0 && y1 > y0 {
            let r = Rect {
                x: x0,
                y: y0,
                w: x1 - x0,
                h: y1 - y0,
            };
            self.shown
                .update(|s| filters::apply_region(&work, &a, Arc::make_mut(s), r));
        }
    }

    /// The document with the adjustments baked in: what export writes.
    pub fn baked(&self) -> Image {
        filters::apply(&self.current(), &self.adjust())
    }

    /// The color the tool paints with; the eraser clears to transparent.
    pub fn ink(&self) -> [u8; 4] {
        match self.tool.get_untracked() {
            Tool::Eraser => [0; 4],
            _ => rgba8(swatch_color(self.swatch.get_untracked())),
        }
    }

    pub fn width(&self) -> f32 {
        self.size.get_untracked() as f32
    }

    /// Records `image` as an edit called `label`, refitting the view when
    /// the document's size changed.
    pub fn commit(&self, label: &str, image: Image) {
        self.commit_with(label, image, self.adjust());
    }

    /// Records `image` with the controls `after` it; the step before keeps
    /// the controls as they were, so undo brings them back.
    fn commit_with(&self, label: &str, image: Image, after: Adjust) {
        let before = self.adjust();
        let resized = self.history.with_untracked(|h| {
            let c = h.current();
            (c.w, c.h) != (image.w, image.h)
        });
        self.working.set(None);
        self.history.update(|h| {
            h.keep_adjust(before);
            h.push(label, image, after);
        });
        self.status
            .set(t!("image_editor.status.step_added", label = label).to_string());
        if resized {
            self.crop.set(None);
            self.fit();
        }
    }

    /// Applies a transform of the whole document as one edit.
    pub fn transform(&self, label: &str, f: impl Fn(&Image) -> Image) {
        let next = f(&self.current());
        self.crop.set(None);
        self.commit(label, next);
    }

    /// Moves through the history, called `verb` in the status line; the
    /// controls follow the step shown and the view refits on a new size.
    pub fn travel(&self, verb: &str, step: impl FnOnce(&mut History)) {
        batch(|| self.travel_now(verb, step));
    }

    fn travel_now(&self, verb: &str, step: impl FnOnce(&mut History)) {
        let before = self.current();
        let live = self.adjust();
        self.history.update(|h| {
            h.keep_adjust(live);
            step(h);
        });
        self.working.set(None);
        self.crop.set(None);
        let (label, adjust) = self
            .history
            .with_untracked(|h| (h.entry().label.clone(), h.entry().adjust));
        self.set_controls(adjust);
        self.settled.set(adjust);
        self.status.set(format!("{verb} · {label}"));
        let after = self.current();
        if (before.w, before.h) != (after.w, after.h) {
            self.fit();
        }
    }

    /// Bakes the adjustments into the document and resets the sliders.
    pub fn apply_adjust(&self) {
        let a = self.adjust();
        if a.is_identity() {
            return;
        }
        let label = t!("image_editor.step.adjust", summary = a.summary()).to_string();
        batch(|| {
            self.commit_with(&label, self.baked(), Adjust::default());
            self.reset_adjust();
            self.settled.set(Adjust::default());
            self.before.set(false);
        });
    }

    /// Zooms so the document fits the stage, centered.
    pub fn fit(&self) {
        let (sw, sh) = self.stage.get_untracked();
        if sw <= 0.0 || sh <= 0.0 {
            return;
        }
        let doc = self.current();
        let (w, h) = (doc.w as f32, doc.h as f32);
        let z = ((sw - 24.0) / w).min((sh - 24.0) / h).clamp(0.05, 16.0);
        self.zoom.set(z);
        self.pan.set(((sw - w * z) / 2.0, (sh - h * z) / 2.0));
    }

    /// Zooms by `factor` about the stage's center.
    pub fn zoom_by(&self, factor: f32) {
        let z = self.zoom.get_untracked();
        let next = (z * factor).clamp(0.05, 16.0);
        let (sw, sh) = self.stage.get_untracked();
        let (cx, cy) = (sw / 2.0, sh / 2.0);
        let k = next / z;
        self.pan
            .update(|p| *p = (cx - (cx - p.0) * k, cy - (cy - p.1) * k));
        self.zoom.set(next);
    }

    /// A stage point in document pixels.
    pub fn doc_point(&self, at: Pt) -> Pt {
        let (p, z) = (self.pan.get_untracked(), self.zoom.get_untracked());
        ((at.0 - p.0) / z, (at.1 - p.1) / z)
    }

    /// A finger or button went down on the stage at `at`.
    pub fn press(&self, at: Pt) {
        let d = self.doc_point(at);
        self.drag.set(Some(Drag {
            start: d,
            now: d,
            screen: at,
        }));
        match self.tool.get_untracked() {
            Tool::Brush | Tool::Eraser => {
                let mut img = (*self.current()).clone();
                paint::stamp(&mut img, d, self.width() / 2.0, self.ink());
                self.working.set(Some(Arc::new(img)));
                self.redraw_box(d, d);
            }
            Tool::Fill => {
                let mut img = (*self.current()).clone();
                if paint::flood_fill(&mut img, d, self.ink(), 48) > 0 {
                    self.commit(&tr("image_editor.tool.fill"), img);
                }
            }
            Tool::Crop => self.crop.set(None),
            _ => {}
        }
    }

    /// The pointer moved to `at` while down.
    pub fn moved(&self, at: Pt) {
        let Some(drag) = self.drag.get_untracked() else {
            return;
        };
        let d = self.doc_point(at);
        match self.tool.get_untracked() {
            Tool::Brush | Tool::Eraser => {
                let (width, ink) = (self.width(), self.ink());
                self.working.update(|w| {
                    if let Some(img) = w {
                        paint::segment(Arc::make_mut(img), drag.now, d, width, ink);
                    }
                });
                self.redraw_box(drag.now, d);
            }
            Tool::Pan => self
                .pan
                .update(|p| *p = (p.0 + at.0 - drag.screen.0, p.1 + at.1 - drag.screen.1)),
            _ => {}
        }
        self.drag.set(Some(Drag {
            now: d,
            screen: at,
            ..drag
        }));
    }

    /// The pointer lifted: strokes and shapes become history steps, a crop
    /// waits for Apply.
    pub fn release(&self) {
        let Some(drag) = self.drag.get_untracked() else {
            return;
        };
        self.drag.set(None);
        let tool = self.tool.get_untracked();
        let (a, b, width, ink) = (drag.start, drag.now, self.width(), self.ink());
        let mut img = (*self.current()).clone();
        match tool {
            Tool::Brush | Tool::Eraser => {
                if let Some(done) = self.working.get_untracked() {
                    self.commit(&tool_label(tool), (*done).clone());
                }
            }
            Tool::Line => {
                paint::segment(&mut img, a, b, width, ink);
                self.commit(&tr("image_editor.tool.line"), img);
            }
            Tool::Rect => {
                paint::rect_outline(&mut img, a, b, width, ink);
                self.commit(&tr("image_editor.tool.rectangle"), img);
            }
            Tool::Ellipse => {
                paint::ellipse_outline(&mut img, a, b, width, ink);
                self.commit(&tr("image_editor.tool.ellipse"), img);
            }
            Tool::Crop => {
                let r = Rect::spanning(a, b, img.w, img.h);
                self.crop.set(r);
                if let Some(r) = r {
                    let (w, h, x, y) = (r.w, r.h, r.x, r.y);
                    self.status.set(
                        t!("image_editor.status.crop", w = w, h = h, x = x, y = y).to_string(),
                    );
                }
            }
            Tool::Fill | Tool::Pan => {}
        }
    }

    pub fn apply_crop(&self) {
        let Some(r) = self.crop.get_untracked() else {
            return;
        };
        let doc = self.current();
        if r.x + r.w <= doc.w && r.y + r.h <= doc.h {
            self.transform(&tr("image_editor.tool.crop"), |img| img.crop(r));
        }
    }
}
