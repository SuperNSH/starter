//! The spatial index: a uniform grid of buckets over the world, each
//! holding the ids of the notes whose rectangles touch it. Culling asks it
//! for the view's rectangle; a tap asks it for the point under the finger.

use std::collections::HashMap;

use super::viewport::Rect;

/// A bucket's side, in world units: a few notes wide, so a query at any
/// zoom touches few empty buckets and a note sits in one to four.
pub(crate) const CELL: f32 = 512.0;

#[derive(Debug, Clone, Default)]
pub(crate) struct GridIndex {
    buckets: HashMap<(i32, i32), Vec<u32>>,
    /// The buckets in use, so a query wider than the field clamps to it.
    min: (i32, i32),
    max: (i32, i32),
}

fn cell_of(v: f32) -> i32 {
    (v / CELL).floor() as i32
}

/// The bucket range a rectangle spans.
fn span(r: &Rect) -> ((i32, i32), (i32, i32)) {
    (
        (cell_of(r.x), cell_of(r.y)),
        (cell_of(r.right()), cell_of(r.bottom())),
    )
}

impl GridIndex {
    pub(crate) fn insert(&mut self, id: u32, r: &Rect) {
        let ((x0, y0), (x1, y1)) = span(r);
        if self.buckets.is_empty() {
            (self.min, self.max) = ((x0, y0), (x1, y1));
        }
        self.min = (self.min.0.min(x0), self.min.1.min(y0));
        self.max = (self.max.0.max(x1), self.max.1.max(y1));
        for cx in x0..=x1 {
            for cy in y0..=y1 {
                self.buckets.entry((cx, cy)).or_default().push(id);
            }
        }
    }

    /// Takes `id` out of the buckets `r` (its rectangle when inserted)
    /// spans.
    pub(crate) fn remove(&mut self, id: u32, r: &Rect) {
        let ((x0, y0), (x1, y1)) = span(r);
        for cx in x0..=x1 {
            for cy in y0..=y1 {
                if let Some(ids) = self.buckets.get_mut(&(cx, cy)) {
                    ids.retain(|&i| i != id);
                }
            }
        }
    }

    /// The ids in the buckets `r` touches, ascending (the drawing order),
    /// each once. Candidates: the caller tests the rectangles themselves.
    pub(crate) fn query(&self, r: &Rect) -> Vec<u32> {
        let ((x0, y0), (x1, y1)) = span(r);
        let (x0, y0) = (x0.max(self.min.0), y0.max(self.min.1));
        let (x1, y1) = (x1.min(self.max.0), y1.min(self.max.1));
        let mut out = Vec::new();
        for cx in x0..=x1 {
            for cy in y0..=y1 {
                if let Some(ids) = self.buckets.get(&(cx, cy)) {
                    out.extend_from_slice(ids);
                }
            }
        }
        out.sort_unstable();
        out.dedup();
        out
    }

    /// The topmost (last drawn) of the ids in the point's bucket whose
    /// rectangle, as `rect_of` gives it, contains the point.
    pub(crate) fn hit(&self, p: (f32, f32), rect_of: impl Fn(u32) -> Option<Rect>) -> Option<u32> {
        let ids = self.buckets.get(&(cell_of(p.0), cell_of(p.1)))?;
        ids.iter()
            .copied()
            .filter(|&id| rect_of(id).is_some_and(|r| r.contains(p)))
            .max()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_query_finds_what_overlaps_and_skips_the_rest() {
        let mut ix = GridIndex::default();
        ix.insert(0, &Rect::new(10.0, 10.0, 100.0, 80.0));
        ix.insert(1, &Rect::new(5000.0, 5000.0, 100.0, 80.0));
        // Straddles four buckets, and is reported once.
        ix.insert(2, &Rect::new(500.0, 500.0, 40.0, 40.0));
        assert_eq!(ix.query(&Rect::new(0.0, 0.0, 600.0, 600.0)), vec![0, 2]);
        assert_eq!(ix.query(&Rect::new(4900.0, 4900.0, 50.0, 50.0)), vec![1]);
        assert_eq!(ix.query(&Rect::new(-1e7, -1e7, 2e7, 2e7)), vec![0, 1, 2]);
    }

    #[test]
    fn remove_takes_an_id_out_of_every_bucket() {
        let mut ix = GridIndex::default();
        let r = Rect::new(500.0, 500.0, 40.0, 40.0);
        ix.insert(7, &r);
        ix.remove(7, &r);
        assert!(ix.query(&Rect::new(0.0, 0.0, 2000.0, 2000.0)).is_empty());
    }

    #[test]
    fn a_hit_picks_the_topmost_note_under_the_point() {
        let rects = [
            Rect::new(0.0, 0.0, 100.0, 100.0),
            Rect::new(50.0, 50.0, 100.0, 100.0),
        ];
        let mut ix = GridIndex::default();
        for (i, r) in rects.iter().enumerate() {
            ix.insert(i as u32, r);
        }
        let of = |id: u32| rects.get(id as usize).copied();
        assert_eq!(ix.hit((60.0, 60.0), of), Some(1));
        assert_eq!(ix.hit((10.0, 10.0), of), Some(0));
        assert_eq!(ix.hit((300.0, 300.0), of), None);
    }
}
