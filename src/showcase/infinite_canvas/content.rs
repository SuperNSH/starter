//! The note field: a seeded, deterministic generator of clustered notes
//! and their connectors, and the board that keeps them with the spatial
//! index in step through moves, adds and deletes.

use super::index::GridIndex;
use super::viewport::Rect;

/// The field sizes the toolbar offers.
pub(crate) const SIZES: [usize; 3] = [1_000, 5_000, 20_000];

/// The seed every field grows from, so a size always gives the same field.
const SEED: u64 = 0x5EED_CA11;

/// Cluster centers sit on a grid this far apart; the world origin falls
/// in the gap between four of them.
const SPACING: f32 = 1_820.0;

/// SplitMix64: small, fast and deterministic on every target.
#[derive(Debug, Clone)]
pub(crate) struct Rng(u64);

impl Rng {
    pub(crate) fn new(seed: u64) -> Self {
        Self(seed)
    }

    pub(crate) fn next_u64(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    /// A float in `lo..hi`.
    pub(crate) fn range(&mut self, lo: f32, hi: f32) -> f32 {
        lo + (self.next_u64() >> 40) as f32 / (1u64 << 24) as f32 * (hi - lo)
    }

    /// An index below `n`.
    pub(crate) fn below(&mut self, n: usize) -> usize {
        (self.next_u64() % n.max(1) as u64) as usize
    }
}

const ADJECTIVES: [&str; 16] = [
    "Quiet", "Bright", "Early", "Open", "Shared", "Rough", "Final", "Hidden", "Next", "Small",
    "Daily", "Clear", "Loose", "Urgent", "Long", "Fresh",
];
const NOUNS: [&str; 16] = [
    "harbor",
    "draft",
    "launch",
    "review",
    "sketch",
    "budget",
    "roadmap",
    "survey",
    "release",
    "theme",
    "backlog",
    "summit",
    "prototype",
    "metric",
    "outline",
    "retro",
];
const LINES: [&str; 12] = [
    "Collect feedback before Friday",
    "Ask design for a second pass",
    "Numbers look better than last week",
    "Blocked on the API contract",
    "Pair on this with the platform team",
    "Ship behind a flag first",
    "Needs a short write-up",
    "Check the edge cases on phones",
    "Move to the next sprint",
    "Draft is in the shared folder",
    "Keep it under two pages",
    "Follow up with support",
];

/// One note, in world units. `tint` picks one of the five chart tokens.
#[derive(Debug, Clone, PartialEq)]
pub(crate) struct Note {
    pub x: f32,
    pub y: f32,
    pub w: f32,
    pub h: f32,
    pub tint: u8,
    pub title: String,
    pub body: &'static str,
}

impl Note {
    pub(crate) fn rect(&self) -> Rect {
        Rect::new(self.x, self.y, self.w, self.h)
    }
}

/// The board: notes by id (a deleted note leaves `None`, so ids and the
/// drawing order stay put), connectors by id pair, each cluster's id range
/// and the index over the live notes.
#[derive(Debug, Clone, Default)]
pub(crate) struct Board {
    notes: Vec<Option<Note>>,
    live: usize,
    pub edges: Vec<(u32, u32)>,
    pub clusters: Vec<std::ops::Range<u32>>,
    pub index: GridIndex,
    /// Changes whenever a note is added, moved or deleted, and not on a
    /// rename: what the whole-field views (the minimap) recompute on.
    pub layout: u64,
}

/// The next [`Board::layout`] stamp; unique in the process, so a new board
/// never repeats an old one's.
fn next_layout() -> u64 {
    static NEXT: std::sync::atomic::AtomicU64 = std::sync::atomic::AtomicU64::new(1);
    NEXT.fetch_add(1, std::sync::atomic::Ordering::Relaxed)
}

impl Board {
    /// The field of `count` notes, the same for the same count.
    pub(crate) fn generate(count: usize) -> Board {
        let mut rng = Rng::new(SEED ^ count as u64);
        let clusters = count.div_ceil(48).max(1);
        let side = (clusters as f32).sqrt().ceil() as usize;
        let mut board = Board::default();
        let mut made = 0;
        for c in 0..clusters {
            let left = clusters - c;
            let n = if left == 1 {
                count - made
            } else {
                let share = (count - made) as f32 / left as f32 * rng.range(0.6, 1.4);
                (share as usize).clamp(1, count - made - (left - 1))
            };
            let (gx, gy) = ((c % side) as f32, (c / side) as f32);
            let half = (side / 2) as f32;
            let center = (
                (gx - half) * SPACING + SPACING / 2.0 + rng.range(-120.0, 120.0),
                (gy - half) * SPACING + SPACING / 2.0 + rng.range(-120.0, 120.0),
            );
            let cols = (n as f32).sqrt().ceil().max(1.0) as usize;
            let (cell_w, cell_h) = (240.0, 180.0);
            let origin = (
                center.0 - cols as f32 * cell_w / 2.0,
                center.1 - n.div_ceil(cols) as f32 * cell_h / 2.0,
            );
            let first = board.notes.len() as u32;
            let tint = rng.below(5) as u8;
            for i in 0..n {
                let (col, row) = ((i % cols) as f32, (i / cols) as f32);
                let note = Note {
                    x: origin.0 + col * cell_w + rng.range(0.0, 40.0),
                    y: origin.1 + row * cell_h + rng.range(0.0, 30.0),
                    w: rng.range(140.0, 196.0),
                    h: rng.range(96.0, 144.0),
                    // Mostly the cluster's own color, some strays.
                    tint: if rng.below(4) == 0 {
                        rng.below(5) as u8
                    } else {
                        tint
                    },
                    title: format!(
                        "{} {}",
                        ADJECTIVES[rng.below(ADJECTIVES.len())],
                        NOUNS[rng.below(NOUNS.len())]
                    ),
                    body: LINES[rng.below(LINES.len())],
                };
                board.push(note);
                // About one connector per three notes, within the cluster.
                if i > 0 && rng.below(3) == 0 {
                    let to = first + rng.below(i) as u32;
                    board.edges.push((to, first + i as u32));
                }
            }
            made += n;
            board.clusters.push(first..first + n as u32);
        }
        board
    }

    /// The bounds of cluster `at`'s live notes, where they are now;
    /// `None` once all of them are deleted.
    pub(crate) fn cluster_bounds(&self, at: usize) -> Option<Rect> {
        self.clusters
            .get(at)?
            .clone()
            .filter_map(|id| self.get(id).map(Note::rect))
            .reduce(|a, b| a.union(&b))
    }

    fn push(&mut self, note: Note) -> u32 {
        let id = self.notes.len() as u32;
        self.index.insert(id, &note.rect());
        self.notes.push(Some(note));
        self.live += 1;
        self.layout = next_layout();
        id
    }

    /// The live notes.
    pub(crate) fn len(&self) -> usize {
        self.live
    }

    pub(crate) fn get(&self, id: u32) -> Option<&Note> {
        self.notes.get(id as usize)?.as_ref()
    }

    /// The live notes with their ids, in drawing order.
    pub(crate) fn iter(&self) -> impl Iterator<Item = (u32, &Note)> {
        self.notes
            .iter()
            .enumerate()
            .filter_map(|(i, n)| n.as_ref().map(|n| (i as u32, n)))
    }

    /// The topmost note under a world point.
    pub(crate) fn hit(&self, p: (f32, f32)) -> Option<u32> {
        self.index.hit(p, |id| self.get(id).map(Note::rect))
    }

    /// The notes a world rectangle touches, in drawing order.
    pub(crate) fn within(&self, r: &Rect) -> Vec<u32> {
        let mut ids = self.index.query(r);
        ids.retain(|&id| self.get(id).is_some_and(|n| n.rect().intersects(r)));
        ids
    }

    /// The world every note covers.
    pub(crate) fn bounds(&self) -> Option<Rect> {
        self.iter()
            .map(|(_, n)| n.rect())
            .reduce(|a, b| a.union(&b))
    }

    /// A new note centered on `at`; its id.
    pub(crate) fn add(&mut self, at: (f32, f32)) -> u32 {
        let id = self.notes.len() as u32;
        self.push(Note {
            x: at.0 - 80.0,
            y: at.1 - 56.0,
            w: 160.0,
            h: 112.0,
            tint: (id % 5) as u8,
            title: format!("New note {}", id + 1),
            body: "Double-click the board to add another",
        })
    }

    /// Moves note `id` by `d` world units, keeping the index in step.
    pub(crate) fn translate(&mut self, id: u32, d: (f32, f32)) {
        let Some(Some(note)) = self.notes.get_mut(id as usize) else {
            return;
        };
        let old = note.rect();
        note.x += d.0;
        note.y += d.1;
        let new = note.rect();
        self.index.remove(id, &old);
        self.index.insert(id, &new);
        self.layout = next_layout();
    }

    pub(crate) fn rename(&mut self, id: u32, title: &str) {
        if let Some(Some(note)) = self.notes.get_mut(id as usize) {
            title.clone_into(&mut note.title);
        }
    }

    /// Deletes the notes and the connectors that touch them.
    pub(crate) fn delete(&mut self, ids: &[u32]) {
        for &id in ids {
            if let Some(note) = self.notes.get_mut(id as usize).and_then(Option::take) {
                self.index.remove(id, &note.rect());
                self.live -= 1;
                self.layout = next_layout();
            }
        }
        let gone: std::collections::HashSet<u32> = ids.iter().copied().collect();
        self.edges
            .retain(|(a, b)| !gone.contains(a) && !gone.contains(b));
    }
}

/// `n` with thousands separators: 20000 → "20,000".
pub(crate) fn thousands(n: usize) -> String {
    let digits = n.to_string();
    let mut out = String::new();
    for (i, ch) in digits.chars().enumerate() {
        if i > 0 && (digits.len() - i).is_multiple_of(3) {
            out.push(',');
        }
        out.push(ch);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_rename_keeps_the_layout_stamp_and_a_move_changes_it() {
        let mut board = Board::generate(1_000);
        let before = board.layout;
        board.rename(3, "Renamed");
        assert_eq!(board.layout, before);
        board.translate(3, (10.0, 0.0));
        assert_ne!(board.layout, before);
        assert_ne!(Board::generate(1_000).layout, board.layout);
    }

    #[test]
    fn a_size_gives_that_many_notes_the_same_every_time() {
        for size in SIZES {
            let board = Board::generate(size);
            assert_eq!(board.len(), size);
            assert_eq!(board.iter().count(), size);
        }
        let (a, b) = (Board::generate(1_000), Board::generate(1_000));
        assert_eq!(a.get(123), b.get(123));
        assert_eq!(a.edges, b.edges);
    }

    #[test]
    fn notes_vary_and_connectors_join_live_notes() {
        let board = Board::generate(1_000);
        let tints: std::collections::BTreeSet<u8> = board.iter().map(|(_, n)| n.tint).collect();
        assert_eq!(tints.len(), 5);
        assert!(board.edges.len() > 200, "{}", board.edges.len());
        assert!(
            board
                .edges
                .iter()
                .all(|(a, b)| board.get(*a).is_some() && board.get(*b).is_some())
        );
        assert!(board.clusters.len() > 10);
    }

    #[test]
    fn a_cluster_is_framed_where_its_notes_are_now() {
        let mut board = Board::generate(SIZES[0]);
        let ids = board.clusters[0].clone();
        let before = board.cluster_bounds(0).expect("the cluster has notes");
        let all: Vec<u32> = ids.clone().collect();
        for &id in &all {
            board.translate(id, (500.0, 0.0));
        }
        let moved = board.cluster_bounds(0).expect("the cluster has notes");
        assert_eq!(moved.x, before.x + 500.0);
        board.delete(&all);
        assert_eq!(board.cluster_bounds(0), None);
    }

    #[test]
    fn the_origin_is_clear_so_a_drag_there_pans() {
        for size in SIZES {
            assert_eq!(Board::generate(size).hit((0.0, 0.0)), None);
        }
    }

    #[test]
    fn the_index_follows_moves_and_deletes() {
        let mut board = Board::generate(1_000);
        let n = board.get(10).cloned().unwrap_or_else(|| panic!("note 10"));
        let inside = (n.x + 5.0, n.y + 5.0);
        assert_eq!(board.hit(inside), Some(10));
        board.translate(10, (1e6, 0.0));
        assert_ne!(board.hit(inside), Some(10));
        assert_eq!(board.hit((inside.0 + 1e6, inside.1)), Some(10));
        board.delete(&[10]);
        assert_eq!(board.len(), 999);
        assert_eq!(board.hit((inside.0 + 1e6, inside.1)), None);
        assert!(board.edges.iter().all(|(a, b)| *a != 10 && *b != 10));
    }

    #[test]
    fn culling_returns_only_what_the_rect_touches() {
        let board = Board::generate(5_000);
        let view = Rect::new(-600.0, -400.0, 1200.0, 800.0);
        let seen = board.within(&view);
        assert!(!seen.is_empty() && seen.len() < 200, "{}", seen.len());
        let brute: Vec<u32> = board
            .iter()
            .filter(|(_, n)| n.rect().intersects(&view))
            .map(|(id, _)| id)
            .collect();
        assert_eq!(seen, brute);
    }

    #[test]
    fn an_added_note_is_found_where_it_was_put() {
        let mut board = Board::generate(1_000);
        let id = board.add((50_000.0, 50_000.0));
        assert_eq!(board.hit((50_000.0, 50_000.0)), Some(id));
        assert_eq!(board.len(), 1_001);
    }

    #[test]
    fn thousands_groups_digits() {
        assert_eq!(thousands(7), "7");
        assert_eq!(thousands(1_000), "1,000");
        assert_eq!(thousands(20_000), "20,000");
        assert_eq!(thousands(1_234_567), "1,234,567");
    }
}
