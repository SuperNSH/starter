//! The page's state: where each palette sits (saved in `Storage`, so a
//! later visit and a later launch find them where they were) and what the
//! paint canvas draws with, which the palettes write and the canvas reads.

use nsh_core::storage::Storage;
use serde::{Deserialize, Serialize};

use super::geometry::{self, Dock, Extent, HEdge, Pos, VEdge};

/// The storage key the palette layout lives under.
pub(crate) const LAYOUT_KEY: &str = "floating.layout";

/// The three palettes.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub(crate) enum PaletteId {
    Tools,
    Colors,
    Layers,
}

impl PaletteId {
    pub(crate) const ALL: [PaletteId; 3] = [PaletteId::Tools, PaletteId::Colors, PaletteId::Layers];

    /// The title a person reads.
    pub(crate) fn title(self) -> &'static str {
        match self {
            PaletteId::Tools => "Tools",
            PaletteId::Colors => "Colors",
            PaletteId::Layers => "Layers",
        }
    }

    /// The string key of its title, for what is drawn; [`Self::title`]
    /// stays the English name screen readers and tests read.
    pub(crate) fn title_key(self) -> &'static str {
        match self {
            PaletteId::Tools => "floating.palette.tools",
            PaletteId::Colors => "floating.palette.colors",
            PaletteId::Layers => "floating.palette.layers",
        }
    }

    /// The slug of its test ids and window id.
    pub(crate) fn slug(self) -> &'static str {
        match self {
            PaletteId::Tools => "tools",
            PaletteId::Colors => "colors",
            PaletteId::Layers => "layers",
        }
    }

    /// Its panel's width, and its body's height under the title bar.
    pub(crate) fn body(self) -> Extent {
        match self {
            PaletteId::Tools => Extent { w: 176.0, h: 132.0 },
            PaletteId::Colors => Extent { w: 188.0, h: 120.0 },
            PaletteId::Layers => Extent { w: 208.0, h: 148.0 },
        }
    }
}

/// The title bar's height: a collapsed palette is only this.
pub(crate) const TITLE_BAR: f32 = 36.0;

/// One palette's place and state.
#[derive(Clone, Copy, Debug, PartialEq, Serialize, Deserialize)]
pub(crate) struct Palette {
    pub id: PaletteId,
    pub pos: Pos,
    pub dock: Dock,
    pub collapsed: bool,
    pub open: bool,
}

impl Palette {
    /// The panel's size now: the title bar alone while collapsed.
    pub(crate) fn size(&self) -> Extent {
        let body = self.id.body();
        Extent {
            w: body.w,
            h: if self.collapsed {
                TITLE_BAR
            } else {
                TITLE_BAR + body.h
            },
        }
    }

    /// Where it sits in `area`.
    pub(crate) fn at(&self, area: Extent) -> Pos {
        geometry::place(self.pos, self.dock, self.size(), area)
    }
}

/// Every palette and their stacking order, bottom first.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub(crate) struct Layout {
    pub palettes: Vec<Palette>,
    pub order: Vec<PaletteId>,
}

impl Default for Layout {
    /// Tools docked top left, Colors top right, Layers bottom right: docks,
    /// so the first layout fits any width.
    fn default() -> Self {
        let palette = |id, h, v| Palette {
            id,
            pos: Pos::default(),
            dock: Dock { h, v },
            collapsed: false,
            open: true,
        };
        Layout {
            palettes: vec![
                palette(PaletteId::Tools, Some(HEdge::Left), Some(VEdge::Top)),
                palette(PaletteId::Colors, Some(HEdge::Right), Some(VEdge::Top)),
                palette(PaletteId::Layers, Some(HEdge::Right), Some(VEdge::Bottom)),
            ],
            order: PaletteId::ALL.to_vec(),
        }
    }
}

impl Layout {
    /// The palette `id` (every layout has all three).
    pub(crate) fn get(&self, id: PaletteId) -> Palette {
        self.palettes
            .iter()
            .copied()
            .find(|p| p.id == id)
            .unwrap_or_else(|| Layout::default().get(id))
    }

    /// Changes the palette `id` with `f`.
    pub(crate) fn edit(&mut self, id: PaletteId, f: impl FnOnce(&mut Palette)) {
        if let Some(p) = self.palettes.iter_mut().find(|p| p.id == id) {
            f(p);
        }
    }

    /// A stored layout with a palette missing (an older save) is repaired
    /// from the default rather than dropped.
    fn repaired(mut self) -> Self {
        let default = Layout::default();
        for id in PaletteId::ALL {
            if !self.palettes.iter().any(|p| p.id == id) {
                self.palettes.push(default.get(id));
            }
            if !self.order.contains(&id) {
                self.order.insert(0, id);
            }
        }
        self
    }
}

/// The saved layout, or the default when none is saved or it is unreadable.
pub(crate) fn load_layout() -> Layout {
    Storage::get_item(LAYOUT_KEY)
        .and_then(|json| serde_json::from_str::<Layout>(&json).ok())
        .map(Layout::repaired)
        .unwrap_or_default()
}

/// Saves `layout`; a store that refuses (no data directory) keeps the
/// session's copy only.
pub(crate) fn save_layout(layout: &Layout) {
    if let Ok(json) = serde_json::to_string(layout) {
        let _ = Storage::set_item(LAYOUT_KEY, json);
    }
}

/// What the canvas draws with.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Tool {
    Pen,
    Brush,
    Rectangle,
    Eraser,
}

impl Tool {
    pub(crate) const ALL: [Tool; 4] = [Tool::Pen, Tool::Brush, Tool::Rectangle, Tool::Eraser];

    pub(crate) fn name(self) -> &'static str {
        match self {
            Tool::Pen => "Pen",
            Tool::Brush => "Brush",
            Tool::Rectangle => "Rectangle",
            Tool::Eraser => "Eraser",
        }
    }

    /// The string key of its drawn name.
    pub(crate) fn key(self) -> &'static str {
        match self {
            Tool::Pen => "floating.tool.pen",
            Tool::Brush => "floating.tool.brush",
            Tool::Rectangle => "floating.tool.rectangle",
            Tool::Eraser => "floating.tool.eraser",
        }
    }

    /// The line width a stroke of this tool gets.
    pub(crate) fn width(self) -> f32 {
        match self {
            Tool::Pen => 2.5,
            Tool::Brush => 10.0,
            Tool::Rectangle => 3.0,
            Tool::Eraser => 18.0,
        }
    }
}

/// The swatches' names, in the order of [`super::paint::swatch_color`].
pub(crate) const SWATCHES: [&str; 6] = ["Ink", "Indigo", "Sky", "Green", "Amber", "Pink"];

/// The string keys of the swatches' drawn names, in [`SWATCHES`]' order.
pub(crate) const SWATCH_KEYS: [&str; 6] = [
    "floating.swatch.ink",
    "floating.swatch.indigo",
    "floating.swatch.sky",
    "floating.swatch.green",
    "floating.swatch.amber",
    "floating.swatch.pink",
];

/// The layers, bottom first.
pub(crate) const LAYERS: [&str; 3] = ["Background", "Sketch", "Details"];

/// The string keys of the layers' drawn names, in [`LAYERS`]' order.
pub(crate) const LAYER_KEYS: [&str; 3] = [
    "floating.layer.background",
    "floating.layer.sketch",
    "floating.layer.details",
];

/// The string under `key` in the current language. Tracked.
pub(crate) fn tr(key: &str) -> String {
    crate::store::locale::app_locale();
    rust_i18n::t!(key).to_string()
}

/// The string under `key` with each `%{name}` filled by its value. Tracked.
pub(crate) fn fill(key: &str, values: &[(&str, &dyn std::fmt::Display)]) -> String {
    values.iter().fold(tr(key), |text, (name, value)| {
        text.replace(&format!("%{{{name}}}"), &value.to_string())
    })
}

/// A mark on the canvas: a freehand stroke or a rectangle (its first and
/// last points are the corners), on a layer, in a swatch.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct Mark {
    pub tool: Tool,
    pub swatch: usize,
    pub layer: usize,
    pub points: Vec<(f32, f32)>,
}

impl Mark {
    /// Whether `at` touches this mark, within `reach` points.
    pub(crate) fn touches(&self, at: (f32, f32), reach: f32) -> bool {
        let near = |(x, y): (f32, f32)| (x - at.0).hypot(y - at.1) <= reach + self.tool.width();
        match self.tool {
            Tool::Rectangle => {
                let (Some(a), Some(b)) = (self.points.first(), self.points.last()) else {
                    return false;
                };
                let (x0, x1) = (a.0.min(b.0) - reach, a.0.max(b.0) + reach);
                let (y0, y1) = (a.1.min(b.1) - reach, a.1.max(b.1) + reach);
                (x0..=x1).contains(&at.0) && (y0..=y1).contains(&at.1)
            }
            _ => self.points.iter().copied().any(near),
        }
    }
}

/// The paint state the palettes and the canvas share.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct Paint {
    pub tool: Tool,
    pub swatch: usize,
    pub layer: usize,
    pub visible: [bool; 3],
    pub marks: Vec<Mark>,
}

impl Default for Paint {
    fn default() -> Self {
        Paint {
            tool: Tool::Pen,
            swatch: 1,
            layer: 1,
            visible: [true; 3],
            marks: Vec::new(),
        }
    }
}

impl Paint {
    /// A press at `at` starts a mark with the current tool, swatch and
    /// layer, or erases what it touches on the current layer.
    pub(crate) fn begin(&mut self, at: (f32, f32)) {
        if self.tool == Tool::Eraser {
            self.erase(at);
            return;
        }
        self.marks.push(Mark {
            tool: self.tool,
            swatch: self.swatch,
            layer: self.layer,
            points: vec![at],
        });
    }

    /// The pointer moved to `at` while down.
    pub(crate) fn extend(&mut self, at: (f32, f32)) {
        if self.tool == Tool::Eraser {
            self.erase(at);
            return;
        }
        if let Some(mark) = self.marks.last_mut() {
            match mark.tool {
                Tool::Rectangle => {
                    mark.points.truncate(1);
                    mark.points.push(at);
                }
                _ if mark.points.last() != Some(&at) => mark.points.push(at),
                _ => {}
            }
        }
    }

    /// Removes the current layer's marks that `at` touches; hidden layers
    /// are out of reach.
    fn erase(&mut self, at: (f32, f32)) {
        let layer = self.layer;
        if !self.visible[layer] {
            return;
        }
        self.marks
            .retain(|m| m.layer != layer || !m.touches(at, Tool::Eraser.width() / 2.0));
    }

    /// The marks on `layer`.
    pub(crate) fn count_on(&self, layer: usize) -> usize {
        self.marks.iter().filter(|m| m.layer == layer).count()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_layout_survives_a_round_trip_and_a_missing_palette_is_repaired() {
        let mut layout = Layout::default();
        layout.edit(PaletteId::Colors, |p| {
            p.pos = Pos { x: 40.0, y: 50.0 };
            p.dock = Dock::default();
            p.collapsed = true;
        });
        let json = serde_json::to_string(&layout).unwrap();
        let back: Layout = serde_json::from_str(&json).unwrap();
        assert_eq!(back, layout);

        let partial = Layout {
            palettes: vec![layout.get(PaletteId::Colors)],
            order: vec![PaletteId::Colors],
        }
        .repaired();
        assert_eq!(partial.palettes.len(), 3);
        assert_eq!(partial.order.last(), Some(&PaletteId::Colors));
        assert!(partial.get(PaletteId::Colors).collapsed);
    }

    #[test]
    fn a_collapsed_palette_is_its_title_bar() {
        let mut p = Layout::default().get(PaletteId::Tools);
        assert_eq!(p.size().h, TITLE_BAR + PaletteId::Tools.body().h);
        p.collapsed = true;
        assert_eq!(p.size().h, TITLE_BAR);
    }

    #[test]
    fn marks_take_the_current_swatch_and_layer() {
        let mut paint = Paint {
            swatch: 3,
            layer: 2,
            ..Paint::default()
        };
        paint.begin((10.0, 10.0));
        paint.extend((20.0, 12.0));
        paint.extend((20.0, 12.0));
        assert_eq!(paint.marks.len(), 1);
        assert_eq!(paint.marks[0].swatch, 3);
        assert_eq!(paint.marks[0].layer, 2);
        assert_eq!(paint.marks[0].points.len(), 2);
    }

    #[test]
    fn a_rectangle_keeps_two_corners() {
        let mut paint = Paint {
            tool: Tool::Rectangle,
            ..Paint::default()
        };
        paint.begin((0.0, 0.0));
        paint.extend((10.0, 10.0));
        paint.extend((40.0, 30.0));
        assert_eq!(paint.marks[0].points, vec![(0.0, 0.0), (40.0, 30.0)]);
        assert!(paint.marks[0].touches((20.0, 15.0), 0.0));
    }

    #[test]
    fn the_eraser_removes_only_the_current_layers_marks() {
        let mut paint = Paint::default();
        paint.begin((50.0, 50.0));
        paint.layer = 2;
        paint.begin((52.0, 50.0));
        paint.tool = Tool::Eraser;
        paint.begin((50.0, 50.0));
        assert_eq!(paint.count_on(1), 1);
        assert_eq!(paint.count_on(2), 0);
    }
}
