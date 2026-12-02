//! The undo history: a bounded list of snapshots with a cursor. Each edit
//! stores the whole document after it (shared, so an unchanged image costs
//! nothing); undo and redo move the cursor, a new edit drops what was
//! ahead of it, and the oldest entries fall off past the limit.

use std::sync::Arc;

use super::{doc::Image, filters::Adjust};

/// How many snapshots the history keeps, the opening one included.
pub(crate) const LIMIT: usize = 24;

/// One step: what it was called, the document after it, and the
/// adjustment controls that go with that document.
#[derive(Clone, PartialEq, Debug)]
pub(crate) struct Entry {
    pub label: String,
    pub image: Arc<Image>,
    pub adjust: Adjust,
}

/// The snapshots and the one showing.
#[derive(Clone, PartialEq, Debug)]
pub(crate) struct History {
    entries: Vec<Entry>,
    at: usize,
    limit: usize,
    /// Entries dropped off the front, so labels keep their numbers.
    dropped: usize,
}

impl History {
    /// A history starting at `image`, keeping at most `limit` snapshots.
    pub fn new(label: impl Into<String>, image: Image, limit: usize) -> History {
        History {
            entries: vec![Entry {
                label: label.into(),
                image: Arc::new(image),
                adjust: Adjust::default(),
            }],
            at: 0,
            limit: limit.max(2),
            dropped: 0,
        }
    }

    /// The document now.
    pub fn current(&self) -> Arc<Image> {
        self.entries[self.at].image.clone()
    }

    /// The current entry, as [`Self::entries`] lists it.
    pub fn entry(&self) -> &Entry {
        &self.entries[self.at]
    }

    /// Remembers the controls as they are now with the current document.
    pub fn keep_adjust(&mut self, adjust: Adjust) {
        self.entries[self.at].adjust = adjust;
    }

    /// Records an edit after the current one, dropping any redo steps.
    pub fn push(&mut self, label: impl Into<String>, image: Image, adjust: Adjust) {
        self.entries.truncate(self.at + 1);
        self.entries.push(Entry {
            label: label.into(),
            image: Arc::new(image),
            adjust,
        });
        if self.entries.len() > self.limit {
            let extra = self.entries.len() - self.limit;
            self.entries.drain(..extra);
            self.dropped += extra;
        }
        self.at = self.entries.len() - 1;
    }

    pub fn can_undo(&self) -> bool {
        self.at > 0
    }

    pub fn can_redo(&self) -> bool {
        self.at + 1 < self.entries.len()
    }

    /// Steps back; false when there is nothing to undo.
    pub fn undo(&mut self) -> bool {
        let moved = self.can_undo();
        if moved {
            self.at -= 1;
        }
        moved
    }

    /// Steps forward; false when there is nothing to redo.
    pub fn redo(&mut self) -> bool {
        let moved = self.can_redo();
        if moved {
            self.at += 1;
        }
        moved
    }

    /// Shows entry `i` (as [`Self::entries`] lists them).
    pub fn jump(&mut self, i: usize) {
        if i < self.entries.len() {
            self.at = i;
        }
    }

    pub fn entries(&self) -> &[Entry] {
        &self.entries
    }

    /// The index of the entry showing.
    pub fn at(&self) -> usize {
        self.at
    }

    /// The step number of entry `i` since the history began.
    pub fn number(&self, i: usize) -> usize {
        self.dropped + i
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn img(v: u8) -> Image {
        Image::filled(1, 1, [v, 0, 0, 255])
    }

    fn red(h: &History) -> u8 {
        h.current().get(0, 0)[0]
    }

    #[test]
    fn undo_and_redo_move_between_snapshots() {
        let mut h = History::new("Open", img(0), 10);
        assert!(!h.can_undo() && !h.can_redo());
        h.push("A", img(1), Adjust::default());
        h.push("B", img(2), Adjust::default());
        assert!(h.undo());
        assert_eq!(red(&h), 1);
        assert!(h.undo());
        assert!(!h.undo());
        assert_eq!(red(&h), 0);
        assert!(h.redo() && h.redo());
        assert!(!h.redo());
        assert_eq!(red(&h), 2);
    }

    #[test]
    fn a_new_edit_drops_the_redo_steps() {
        let mut h = History::new("Open", img(0), 10);
        h.push("A", img(1), Adjust::default());
        h.push("B", img(2), Adjust::default());
        h.undo();
        h.push("C", img(3), Adjust::default());
        let labels: Vec<_> = h.entries().iter().map(|e| e.label.as_str()).collect();
        assert_eq!(labels, ["Open", "A", "C"]);
        assert!(!h.can_redo());
    }

    #[test]
    fn the_oldest_steps_fall_off_past_the_limit() {
        let mut h = History::new("Open", img(0), 3);
        for v in 1..=5 {
            h.push(format!("E{v}"), img(v), Adjust::default());
        }
        assert_eq!(h.entries().len(), 3);
        assert_eq!(h.entries()[0].label, "E3");
        assert_eq!(h.number(0), 3);
        assert_eq!(red(&h), 5);
    }

    #[test]
    fn jumping_shows_an_entry_and_keeps_the_rest() {
        let mut h = History::new("Open", img(0), 10);
        h.push("A", img(1), Adjust::default());
        h.push("B", img(2), Adjust::default());
        h.jump(0);
        assert_eq!(red(&h), 0);
        assert_eq!(h.entries().len(), 3);
        h.jump(9);
        assert_eq!(h.at(), 0);
    }
}
