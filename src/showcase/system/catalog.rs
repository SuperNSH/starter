//! The widget board's model: which widgets are on it, in what order and at
//! what size, saved in `Storage` so the board is the same on the next visit
//! and the next launch.

use nsh_core::storage::Storage;
use serde::{Deserialize, Serialize};

/// The storage key the board lives under.
pub(crate) const BOARD_KEY: &str = "system.widgets";

/// A kind of widget; the board has at most one of each.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub(crate) enum WidgetKind {
    Clock,
    Battery,
    Cpu,
    Memory,
    Network,
    Weather,
    Calendar,
}

impl WidgetKind {
    pub(crate) const ALL: [WidgetKind; 7] = [
        WidgetKind::Clock,
        WidgetKind::Battery,
        WidgetKind::Cpu,
        WidgetKind::Memory,
        WidgetKind::Network,
        WidgetKind::Weather,
        WidgetKind::Calendar,
    ];

    pub(crate) fn title(self) -> &'static str {
        match self {
            WidgetKind::Clock => "Clock",
            WidgetKind::Battery => "Battery",
            WidgetKind::Cpu => "CPU",
            WidgetKind::Memory => "Memory",
            WidgetKind::Network => "Network",
            WidgetKind::Weather => "Weather",
            WidgetKind::Calendar => "Calendar",
        }
    }

    /// The key of the title the board shows (`title` is what screen
    /// readers hear).
    pub(crate) fn title_key(self) -> &'static str {
        match self {
            WidgetKind::Clock => "system.widget.clock",
            WidgetKind::Battery => "system.widget.battery",
            WidgetKind::Cpu => "system.widget.cpu",
            WidgetKind::Memory => "system.widget.memory",
            WidgetKind::Network => "system.widget.network",
            WidgetKind::Weather => "system.widget.weather",
            WidgetKind::Calendar => "system.widget.calendar",
        }
    }

    pub(crate) fn slug(self) -> &'static str {
        match self {
            WidgetKind::Clock => "clock",
            WidgetKind::Battery => "battery",
            WidgetKind::Cpu => "cpu",
            WidgetKind::Memory => "memory",
            WidgetKind::Network => "network",
            WidgetKind::Weather => "weather",
            WidgetKind::Calendar => "calendar",
        }
    }

    /// The size a newly added widget gets.
    pub(crate) fn default_size(self) -> WidgetSize {
        match self {
            WidgetKind::Battery | WidgetKind::Cpu | WidgetKind::Memory => WidgetSize::S,
            _ => WidgetSize::M,
        }
    }
}

/// A widget's size on the board: one column, two, or the full width.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) enum WidgetSize {
    S,
    M,
    L,
}

impl WidgetSize {
    pub(crate) const ALL: [WidgetSize; 3] = [WidgetSize::S, WidgetSize::M, WidgetSize::L];

    pub(crate) fn label(self) -> &'static str {
        match self {
            WidgetSize::S => "S",
            WidgetSize::M => "M",
            WidgetSize::L => "L",
        }
    }
}

/// A widget on the board.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Placed {
    pub kind: WidgetKind,
    pub size: WidgetSize,
}

/// The board: its widgets in order.
#[derive(Clone, Debug, PartialEq, Eq, Serialize, Deserialize)]
pub(crate) struct Board {
    pub widgets: Vec<Placed>,
}

impl Default for Board {
    /// Everything but the network chart, which waits in the catalog.
    fn default() -> Self {
        Board {
            widgets: WidgetKind::ALL
                .into_iter()
                .filter(|kind| *kind != WidgetKind::Network)
                .map(|kind| Placed {
                    kind,
                    size: kind.default_size(),
                })
                .collect(),
        }
    }
}

impl Board {
    pub(crate) fn contains(&self, kind: WidgetKind) -> bool {
        self.widgets.iter().any(|w| w.kind == kind)
    }

    /// `kind`'s size, or its default when it is not on the board.
    pub(crate) fn size_of(&self, kind: WidgetKind) -> WidgetSize {
        self.widgets
            .iter()
            .find(|w| w.kind == kind)
            .map_or(kind.default_size(), |w| w.size)
    }

    /// Adds `kind` at the end; false when it is there already.
    pub(crate) fn add(&mut self, kind: WidgetKind) -> bool {
        if self.contains(kind) {
            return false;
        }
        self.widgets.push(Placed {
            kind,
            size: kind.default_size(),
        });
        true
    }

    pub(crate) fn remove(&mut self, kind: WidgetKind) {
        self.widgets.retain(|w| w.kind != kind);
    }

    /// Moves `kind` by `delta` places, held within the board; false when
    /// it did not move.
    pub(crate) fn move_by(&mut self, kind: WidgetKind, delta: i32) -> bool {
        let Some(from) = self.widgets.iter().position(|w| w.kind == kind) else {
            return false;
        };
        let last = self.widgets.len() as i32 - 1;
        let to = (from as i32 + delta).clamp(0, last) as usize;
        if to == from {
            return false;
        }
        let placed = self.widgets.remove(from);
        self.widgets.insert(to, placed);
        true
    }

    pub(crate) fn resize(&mut self, kind: WidgetKind, size: WidgetSize) {
        if let Some(w) = self.widgets.iter_mut().find(|w| w.kind == kind) {
            w.size = size;
        }
    }

    /// The kinds the catalog still offers.
    pub(crate) fn missing(&self) -> Vec<WidgetKind> {
        WidgetKind::ALL
            .into_iter()
            .filter(|kind| !self.contains(*kind))
            .collect()
    }

    /// A stored board with a kind twice keeps its first.
    fn deduplicated(mut self) -> Self {
        let mut seen = Vec::new();
        self.widgets.retain(|w| {
            let fresh = !seen.contains(&w.kind);
            seen.push(w.kind);
            fresh
        });
        self
    }
}

/// The saved board, or the default one.
pub(crate) fn load_board() -> Board {
    Storage::get_item(BOARD_KEY)
        .and_then(|json| serde_json::from_str::<Board>(&json).ok())
        .map(Board::deduplicated)
        .unwrap_or_default()
}

/// Saves `board`; a store that refuses keeps the session's copy only.
pub(crate) fn save_board(board: &Board) {
    if let Ok(json) = serde_json::to_string(board) {
        let _ = Storage::set_item(BOARD_KEY, json);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_catalog_offers_what_the_board_lacks() {
        let mut board = Board::default();
        assert_eq!(board.missing(), vec![WidgetKind::Network]);
        assert!(board.add(WidgetKind::Network));
        assert!(!board.add(WidgetKind::Network));
        assert!(board.missing().is_empty());
        board.remove(WidgetKind::Clock);
        assert_eq!(board.missing(), vec![WidgetKind::Clock]);
    }

    #[test]
    fn moves_are_held_within_the_board() {
        let mut board = Board::default();
        assert!(!board.move_by(WidgetKind::Clock, -1));
        assert!(board.move_by(WidgetKind::Clock, 1));
        assert_eq!(board.widgets[1].kind, WidgetKind::Clock);
        assert!(board.move_by(WidgetKind::Clock, 50));
        assert_eq!(
            board.widgets.last().map(|w| w.kind),
            Some(WidgetKind::Clock)
        );
    }

    #[test]
    fn a_resize_sticks_and_a_round_trip_keeps_it() {
        let mut board = Board::default();
        board.resize(WidgetKind::Cpu, WidgetSize::L);
        assert_eq!(board.size_of(WidgetKind::Cpu), WidgetSize::L);
        let json = serde_json::to_string(&board).unwrap();
        assert_eq!(serde_json::from_str::<Board>(&json).unwrap(), board);
    }

    #[test]
    fn a_stored_duplicate_is_dropped() {
        let clock = Placed {
            kind: WidgetKind::Clock,
            size: WidgetSize::S,
        };
        let board = Board {
            widgets: vec![
                clock,
                Placed {
                    size: WidgetSize::L,
                    ..clock
                },
            ],
        }
        .deduplicated();
        assert_eq!(board.widgets, vec![clock]);
    }
}
