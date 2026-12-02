//! The palettes' geometry, free of the UI: keeping a panel inside the
//! workspace, snapping it to an edge it was dropped near, and the stacking
//! order a press changes.

use serde::{Deserialize, Serialize};

/// A point in the workspace, from its top left, in points.
#[derive(Clone, Copy, Debug, Default, PartialEq, Serialize, Deserialize)]
pub(crate) struct Pos {
    pub x: f32,
    pub y: f32,
}

/// A width and a height, in points.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub(crate) struct Extent {
    pub w: f32,
    pub h: f32,
}

/// The horizontal edge a panel is docked to, if any.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) enum HEdge {
    Left,
    Right,
}

/// The vertical edge a panel is docked to, if any.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) enum VEdge {
    Top,
    Bottom,
}

/// The edges a panel holds to: a docked panel follows its edge when the
/// workspace resizes.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Dock {
    pub h: Option<HEdge>,
    pub v: Option<VEdge>,
}

impl Dock {
    /// The dock's words for a readout: "left", "top right", "" when free.
    pub(crate) fn describe(self) -> String {
        let v = self.v.map(|v| match v {
            VEdge::Top => "top",
            VEdge::Bottom => "bottom",
        });
        let h = self.h.map(|h| match h {
            HEdge::Left => "left",
            HEdge::Right => "right",
        });
        [v, h].into_iter().flatten().collect::<Vec<_>>().join(" ")
    }
}

/// How near an edge a drop must land to snap to it.
pub(crate) const SNAP_DISTANCE: f32 = 24.0;

/// The gap a docked panel keeps from its edge.
pub(crate) const DOCK_INSET: f32 = 8.0;

/// `pos` moved so a panel of `size` lies inside `area`; a panel larger than
/// the area keeps its top left corner in it.
pub(crate) fn clamp(pos: Pos, size: Extent, area: Extent) -> Pos {
    let max_x = (area.w - size.w).max(0.0);
    let max_y = (area.h - size.h).max(0.0);
    Pos {
        x: pos.x.clamp(0.0, max_x),
        y: pos.y.clamp(0.0, max_y),
    }
}

/// Where a panel with `dock` and its own `pos` sits in `area`: a docked
/// axis follows its edge, a free one keeps `pos`, both clamped.
pub(crate) fn place(pos: Pos, dock: Dock, size: Extent, area: Extent) -> Pos {
    let x = match dock.h {
        Some(HEdge::Left) => DOCK_INSET,
        Some(HEdge::Right) => area.w - size.w - DOCK_INSET,
        None => pos.x,
    };
    let y = match dock.v {
        Some(VEdge::Top) => DOCK_INSET,
        Some(VEdge::Bottom) => area.h - size.h - DOCK_INSET,
        None => pos.y,
    };
    clamp(Pos { x, y }, size, area)
}

/// A drop at `pos`: the edges within [`SNAP_DISTANCE`] dock it, each axis
/// on its own; the result is where it rests and what it holds to.
pub(crate) fn snap(pos: Pos, size: Extent, area: Extent) -> (Pos, Dock) {
    let pos = clamp(pos, size, area);
    let right_gap = area.w - size.w - pos.x;
    let bottom_gap = area.h - size.h - pos.y;
    let h = if pos.x <= SNAP_DISTANCE {
        Some(HEdge::Left)
    } else if right_gap <= SNAP_DISTANCE {
        Some(HEdge::Right)
    } else {
        None
    };
    let v = if pos.y <= SNAP_DISTANCE {
        Some(VEdge::Top)
    } else if bottom_gap <= SNAP_DISTANCE {
        Some(VEdge::Bottom)
    } else {
        None
    };
    let dock = Dock { h, v };
    (place(pos, dock, size, area), dock)
}

/// Moves `id` to the top of the stack (the end of `order`), adding it if
/// it was missing; answers whether the order changed.
pub(crate) fn bring_to_front<T: PartialEq + Copy>(order: &mut Vec<T>, id: T) -> bool {
    if order.last() == Some(&id) {
        return false;
    }
    order.retain(|other| *other != id);
    order.push(id);
    true
}

/// `id`'s stacking level: its place in `order`, above the canvas (0).
pub(crate) fn z_of<T: PartialEq>(order: &[T], id: &T) -> i32 {
    order
        .iter()
        .position(|other| other == id)
        .map_or(1, |at| at as i32 + 1)
}

#[cfg(test)]
mod tests {
    use super::*;

    const AREA: Extent = Extent { w: 800.0, h: 500.0 };
    const PANEL: Extent = Extent { w: 200.0, h: 160.0 };

    #[test]
    fn clamp_keeps_the_panel_inside() {
        assert_eq!(
            clamp(Pos { x: -40.0, y: 900.0 }, PANEL, AREA),
            Pos { x: 0.0, y: 340.0 }
        );
        assert_eq!(
            clamp(Pos { x: 120.0, y: 60.0 }, PANEL, AREA),
            Pos { x: 120.0, y: 60.0 }
        );
    }

    #[test]
    fn clamp_pins_a_panel_wider_than_the_area_to_its_corner() {
        let narrow = Extent { w: 150.0, h: 100.0 };
        assert_eq!(
            clamp(Pos { x: 30.0, y: 30.0 }, PANEL, narrow),
            Pos { x: 0.0, y: 0.0 }
        );
    }

    #[test]
    fn a_drop_near_an_edge_docks_to_it() {
        let (pos, dock) = snap(Pos { x: 590.0, y: 200.0 }, PANEL, AREA);
        assert_eq!(dock.h, Some(HEdge::Right));
        assert_eq!(dock.v, None);
        assert_eq!(pos, Pos { x: 592.0, y: 200.0 });
    }

    #[test]
    fn a_drop_in_a_corner_docks_both_axes() {
        let (pos, dock) = snap(Pos { x: 10.0, y: 335.0 }, PANEL, AREA);
        assert_eq!(dock.describe(), "bottom left");
        assert_eq!(pos, Pos { x: 8.0, y: 332.0 });
    }

    #[test]
    fn a_drop_in_the_middle_stays_free() {
        let (pos, dock) = snap(Pos { x: 300.0, y: 150.0 }, PANEL, AREA);
        assert_eq!(dock, Dock::default());
        assert_eq!(pos, Pos { x: 300.0, y: 150.0 });
        assert_eq!(dock.describe(), "");
    }

    #[test]
    fn a_docked_panel_follows_its_edge_when_the_area_resizes() {
        let dock = Dock {
            h: Some(HEdge::Right),
            v: Some(VEdge::Bottom),
        };
        let wide = place(Pos::default(), dock, PANEL, AREA);
        let narrow = place(Pos::default(), dock, PANEL, Extent { w: 400.0, h: 300.0 });
        assert_eq!(wide, Pos { x: 592.0, y: 332.0 });
        assert_eq!(narrow, Pos { x: 192.0, y: 132.0 });
    }

    #[test]
    fn a_press_brings_a_panel_to_the_front() {
        let mut order = vec!["tools", "colors", "layers"];
        assert!(bring_to_front(&mut order, "tools"));
        assert_eq!(order, ["colors", "layers", "tools"]);
        assert!(!bring_to_front(&mut order, "tools"));
        assert_eq!(z_of(&order, &"tools"), 3);
        assert_eq!(z_of(&order, &"colors"), 1);
    }
}
