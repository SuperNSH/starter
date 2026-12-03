use std::collections::HashMap;

use gpui_form_core::{FieldPath, PathSegment};
use nsh_core::prelude::*;

use crate::validation::{CAUSE_COUNT, ErrorMap, ValidationError};

#[derive(Clone, Debug, PartialEq)]
pub struct FieldMeta {
    pub is_touched: bool,
    pub is_blurred: bool,
    pub was_changed: bool,
    pub is_default_value: bool,
    pub is_validating: bool,
    pub error_map: ErrorMap,
}

impl FieldMeta {
    pub fn is_pristine(&self) -> bool {
        !self.was_changed
    }

    pub fn is_valid(&self) -> bool {
        self.error_map.is_empty()
    }

    pub fn errors(&self) -> Vec<ValidationError> {
        self.error_map.messages()
    }
}

#[derive(Clone, Debug, Default)]
pub(crate) struct Entry {
    pub touched: bool,
    pub blurred: bool,
    pub dirty: bool,
    pub own: ErrorMap,
    pub from_form: ErrorMap,
    pub pending: [bool; CAUSE_COUNT],
}

impl Entry {
    pub fn effective(&self) -> ErrorMap {
        self.from_form.over(&self.own)
    }

    pub fn is_validating(&self) -> bool {
        self.pending.iter().any(|pending| *pending)
    }
}

#[derive(Clone, Copy)]
pub(crate) struct Signals {
    pub touched: Signal<bool>,
    pub blurred: Signal<bool>,
    pub dirty: Signal<bool>,
    pub default: Signal<bool>,
    pub validating: Signal<bool>,
    pub effective: Signal<ErrorMap>,
    pub value: Signal<u64>,
    pub shape: Signal<u64>,
}

impl Signals {
    pub fn new() -> Self {
        Self {
            touched: signal(false),
            blurred: signal(false),
            dirty: signal(false),
            default: signal(true),
            validating: signal(false),
            effective: signal(ErrorMap::default()),
            value: signal(0),
            shape: signal(0),
        }
    }

    pub fn apply(&self, entry: &Entry) {
        self.touched.set(entry.touched);
        self.blurred.set(entry.blurred);
        self.dirty.set(entry.dirty);
        self.validating.set(entry.is_validating());
        self.effective.set(entry.effective());
    }
}

pub(crate) struct Node {
    pub entry: Entry,
    pub sig: Signals,
}

pub(crate) type Entries = HashMap<FieldPath, Node>;

pub(crate) fn remap_rows<V>(
    entries: &mut HashMap<FieldPath, V>,
    prefix: &FieldPath,
    remap: impl Fn(usize) -> Option<usize>,
) {
    let depth = prefix.segments().len();
    let mut moves: Vec<(FieldPath, Option<FieldPath>)> = Vec::new();
    for key in entries.keys() {
        let segments = key.segments();
        if segments.len() <= depth || &segments[..depth] != prefix.segments() {
            continue;
        }
        let PathSegment::Index(row) = segments[depth] else {
            continue;
        };
        let new_row = remap(row);
        if new_row == Some(row) {
            continue;
        }
        let target = new_row.map(|index| {
            let mut moved = segments.to_vec();
            moved[depth] = PathSegment::Index(index);
            FieldPath::from_segments(&moved)
        });
        moves.push((key.clone(), target));
    }
    let mut taken = Vec::with_capacity(moves.len());
    for (old, target) in moves {
        if let Some(entry) = entries.remove(&old) {
            taken.push((target, entry));
        }
    }
    for (target, entry) in taken {
        if let Some(target) = target {
            entries.insert(target, entry);
        }
    }
}

#[derive(Default)]
pub(crate) struct Slot {
    generation: u64,
    task: Option<Spawned<()>>,
}

impl Slot {
    pub fn restart(&mut self) -> u64 {
        self.cancel();
        self.generation
    }

    pub fn cancel(&mut self) {
        self.generation += 1;
        if let Some(task) = self.task.take() {
            task.cancel();
        }
    }

    pub fn is_current(&self, generation: u64) -> bool {
        self.generation == generation
    }

    pub fn set_task(&mut self, task: Spawned<()>) {
        self.task = Some(task);
    }
}

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct ValidationMetaMap {
    pending: [bool; CAUSE_COUNT],
}

impl ValidationMetaMap {
    pub(crate) fn from_pending(pending: [bool; CAUSE_COUNT]) -> Self {
        Self { pending }
    }

    pub fn is_pending(&self, cause: crate::ValidationCause) -> bool {
        self.pending[cause.index()]
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct FieldInfo {
    pub path: FieldPath,
    pub registered: bool,
    pub validation: ValidationMetaMap,
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct FieldMetaBase {
    pub is_touched: bool,
    pub is_blurred: bool,
    pub is_dirty: bool,
    pub own_errors: ErrorMap,
    pub form_errors: ErrorMap,
    pub validation: ValidationMetaMap,
}
