//! The family and size TSX asks the native controls to draw their text in.

use std::sync::{Mutex, PoisonError};

static CONTROL: Mutex<Option<(String, f64)>> = Mutex::new(None);

/// Keeps the family and size for the controls made or updated from now on.
pub(crate) fn set_control(family: String, size: f64) {
    *CONTROL.lock().unwrap_or_else(PoisonError::into_inner) = Some((family, size));
}

/// The family and size TSX last asked for, if it has.
pub(super) fn control() -> Option<(String, f64)> {
    CONTROL
        .lock()
        .unwrap_or_else(PoisonError::into_inner)
        .clone()
}
