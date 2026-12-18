use nsh_core::prelude::*;

use crate::{
    routes::Route,
    store::{appearance::InterfaceStyle, nav},
};

const LIMIT: usize = 50;

#[derive(Clone, Debug, PartialEq)]
pub enum Change {
    Nav(Vec<Route>),
    Dark(bool),
    Palette(&'static str),
    InterfaceStyle(InterfaceStyle),
}

#[derive(Clone, Debug, PartialEq)]
pub struct Entry {
    pub label: String,
    pub change: Change,
}

#[derive(Default, Clone, PartialEq)]
pub struct UndoHistory {
    past: Vec<Entry>,
    future: Vec<Entry>,
}

impl UndoHistory {
    pub fn push(&mut self, entry: Entry) {
        self.past.push(entry);
        let over = self.past.len().saturating_sub(LIMIT);
        self.past.drain(0..over);
        self.future.clear();
    }

    pub fn record(&mut self, current: Vec<Route>) {
        self.push(Entry {
            label: "Navigation".to_owned(),
            change: Change::Nav(current),
        });
    }

    pub fn step_back(&mut self, current: impl FnOnce(&Change) -> Change) -> Option<Entry> {
        let entry = self.past.pop()?;
        self.future.push(Entry {
            label: entry.label.clone(),
            change: current(&entry.change),
        });
        Some(entry)
    }

    pub fn step_forward(&mut self, current: impl FnOnce(&Change) -> Change) -> Option<Entry> {
        let entry = self.future.pop()?;
        self.past.push(Entry {
            label: entry.label.clone(),
            change: current(&entry.change),
        });
        Some(entry)
    }

    pub fn undo(&mut self, current: Vec<Route>) -> Option<Vec<Route>> {
        match self.step_back(|_| Change::Nav(current))?.change {
            Change::Nav(routes) => Some(routes),
            _ => None,
        }
    }

    pub fn redo(&mut self, current: Vec<Route>) -> Option<Vec<Route>> {
        match self.step_forward(|_| Change::Nav(current))?.change {
            Change::Nav(routes) => Some(routes),
            _ => None,
        }
    }

    pub fn labels(&self) -> Vec<String> {
        self.past.iter().rev().map(|e| e.label.clone()).collect()
    }

    pub fn depth(&self) -> (usize, usize) {
        (self.past.len(), self.future.len())
    }
}

pub fn history() -> Signal<UndoHistory> {
    global::<UndoHistory>()
}

pub fn record(label: impl Into<String>, change: Change) {
    history().update(|history| {
        history.push(Entry {
            label: label.into(),
            change,
        })
    });
}

fn current(like: &Change) -> Change {
    match like {
        Change::Nav(_) => Change::Nav(nav::stack().get_untracked().0),
        Change::Dark(_) => Change::Dark(untracked(dark)),
        Change::Palette(_) => Change::Palette(untracked(super::appearance::palette)),
        Change::InterfaceStyle(_) => {
            Change::InterfaceStyle(untracked(super::appearance::interface_style))
        }
    }
}

fn apply(change: Change) {
    match change {
        Change::Nav(routes) => nav::stack().set(nav::Routes(routes)),
        Change::Dark(was_dark) => super::appearance::set_dark(was_dark),
        Change::Palette(key) => super::appearance::apply_key(key),
        Change::InterfaceStyle(style) => super::appearance::apply_style(style),
    }
}

pub fn undo() {
    let mut steps = history().get_untracked();
    if let Some(entry) = steps.step_back(current) {
        history().set(steps);
        apply(entry.change);
    }
}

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
        assert_eq!(history.undo(Vec::new()), Some(steps()));
        assert_eq!(history.redo(steps()), Some(Vec::new()));
    }

    #[test]
    fn the_stack_is_bounded() {
        let mut history = UndoHistory::default();
        for depth in 0..(LIMIT + 10) {
            history.record(vec![Route::Diagnostics; depth]);
        }
        assert_eq!(history.past.len(), LIMIT);
        assert_eq!(
            history.past[0].change,
            Change::Nav(vec![Route::Diagnostics; 10])
        );
    }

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
