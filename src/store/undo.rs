//! Bounded undo and redo over labelled changes: navigation (`nav`
//! snapshots the stack at each change), the appearance and the palette
//! (`appearance`). Each entry keeps the state to return to and a label
//! Diagnostics shows ("Go to Settings", "Theme change").
//!
//! The shell binds the keys (Cmd+Z, Cmd+Shift+Z; Cmd+Y is the shell's to
//! add, calling [`redo`]).

use nsh_core::prelude::*;

use crate::{routes::Route, store::nav};

/// How many steps undo keeps; older entries go.
const LIMIT: usize = 50;

/// The state an entry returns to.
#[derive(Clone, Debug, PartialEq)]
pub enum Change {
    /// The navigation stack.
    Nav(Vec<Route>),
    /// Whether the app was dark.
    Dark(bool),
    /// The palette's key.
    Palette(&'static str),
}

/// One undoable step.
#[derive(Clone, Debug, PartialEq)]
pub struct Entry {
    pub label: String,
    pub change: Change,
}

/// The entries undo can return to and redo can replay, most recent last.
#[derive(Default, Clone, PartialEq)]
pub struct UndoHistory {
    past: Vec<Entry>,
    future: Vec<Entry>,
}

impl UndoHistory {
    /// Records `entry` as a state to come back to; the redo tail goes.
    pub fn push(&mut self, entry: Entry) {
        self.past.push(entry);
        let over = self.past.len().saturating_sub(LIMIT);
        self.past.drain(0..over);
        self.future.clear();
    }

    /// Records a navigation snapshot, labelled "Navigation".
    pub fn record(&mut self, current: Vec<Route>) {
        self.push(Entry {
            label: "Navigation".to_owned(),
            change: Change::Nav(current),
        });
    }

    /// Takes the newest entry; `current` gives the state it replaces,
    /// which redo replays.
    pub fn step_back(&mut self, current: impl FnOnce(&Change) -> Change) -> Option<Entry> {
        let entry = self.past.pop()?;
        self.future.push(Entry {
            label: entry.label.clone(),
            change: current(&entry.change),
        });
        Some(entry)
    }

    /// Takes the entry an undo undid; `current` gives what undo returns to.
    pub fn step_forward(&mut self, current: impl FnOnce(&Change) -> Change) -> Option<Entry> {
        let entry = self.future.pop()?;
        self.past.push(Entry {
            label: entry.label.clone(),
            change: current(&entry.change),
        });
        Some(entry)
    }

    /// The navigation state before the last change, if that was one.
    pub fn undo(&mut self, current: Vec<Route>) -> Option<Vec<Route>> {
        match self.step_back(|_| Change::Nav(current))?.change {
            Change::Nav(routes) => Some(routes),
            _ => None,
        }
    }

    /// The navigation state an undo undid, if that was one.
    pub fn redo(&mut self, current: Vec<Route>) -> Option<Vec<Route>> {
        match self.step_forward(|_| Change::Nav(current))?.change {
            Change::Nav(routes) => Some(routes),
            _ => None,
        }
    }

    /// The labels undo would walk, newest first.
    pub fn labels(&self) -> Vec<String> {
        self.past.iter().rev().map(|e| e.label.clone()).collect()
    }

    /// How many steps undo and redo each hold.
    pub fn depth(&self) -> (usize, usize) {
        (self.past.len(), self.future.len())
    }
}

/// The app's history. Tracked.
pub fn history() -> Signal<UndoHistory> {
    global::<UndoHistory>()
}

/// Records a change labelled `label` whose undo returns to `change`.
pub fn record(label: impl Into<String>, change: Change) {
    history().update(|history| {
        history.push(Entry {
            label: label.into(),
            change,
        })
    });
}

/// What the app shows now, in the shape of `like`.
fn current(like: &Change) -> Change {
    match like {
        Change::Nav(_) => Change::Nav(nav::stack().get_untracked().0),
        Change::Dark(_) => Change::Dark(untracked(dark)),
        Change::Palette(_) => Change::Palette(untracked(super::appearance::palette)),
    }
}

fn apply(change: Change) {
    match change {
        Change::Nav(routes) => nav::stack().set(nav::Routes(routes)),
        Change::Dark(was_dark) => super::appearance::set_dark(was_dark),
        Change::Palette(key) => super::appearance::apply_key(key),
    }
}

/// Steps back one recorded change.
pub fn undo() {
    let mut steps = history().get_untracked();
    if let Some(entry) = steps.step_back(current) {
        history().set(steps);
        apply(entry.change);
    }
}

/// Replays the change undo undid (Cmd+Shift+Z, and Cmd+Y once the shell
/// binds it).
pub fn redo() {
    let mut steps = history().get_untracked();
    if let Some(entry) = steps.step_forward(current) {
        history().set(steps);
        apply(entry.change);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn steps() -> Vec<Route> {
        vec![Route::Diagnostics]
    }

    #[test]
    fn undo_returns_to_the_recorded_state() {
        let mut history = UndoHistory::default();
        assert_eq!(history.undo(Vec::new()), None);
        history.record(steps());
        // Undo returns the recorded state to restore; the caller sets it.
        assert_eq!(history.undo(Vec::new()), Some(steps()));
        // Redo replays the state undo left: the one `undo` was given.
        assert_eq!(history.redo(steps()), Some(Vec::new()));
    }

    #[test]
    fn the_stack_is_bounded() {
        let mut history = UndoHistory::default();
        // Each recorded stack is one page deeper, so its length names it.
        for depth in 0..(LIMIT + 10) {
            history.record(vec![Route::Diagnostics; depth]);
        }
        assert_eq!(history.past.len(), LIMIT);
        assert_eq!(
            history.past[0].change,
            Change::Nav(vec![Route::Diagnostics; 10])
        );
    }

    // Break seen: `step_back` pushed the popped entry's own change to the future — failed on redo's `Dark(true)`.
    #[test]
    fn mixed_entries_keep_labels_and_inverse_states() {
        let mut history = UndoHistory::default();
        history.push(Entry {
            label: "Go to Settings".into(),
            change: Change::Nav(Vec::new()),
        });
        history.push(Entry {
            label: "Theme change".into(),
            change: Change::Dark(false),
        });
        assert_eq!(history.labels(), ["Theme change", "Go to Settings"]);
        let undone = history.step_back(|_| Change::Dark(true)).unwrap();
        assert_eq!(undone.change, Change::Dark(false));
        assert_eq!(history.depth(), (1, 1));
        let redone = history.step_forward(|_| Change::Dark(false)).unwrap();
        assert_eq!(redone.change, Change::Dark(true));
        assert_eq!(redone.label, "Theme change");
    }
}
