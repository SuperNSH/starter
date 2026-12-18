//! `NotchFloater`: the macOS panel that folds over the notch (a pill under
//! the menu bar without one) and opens on hover with the time, the battery
//! and the CPU load.

use std::sync::atomic::{AtomicBool, Ordering};

use nsh_core::{JsonValue, prelude::*};

use crate::native::NOTCH;

/// The floater's frames on a screen, and the CPU load between two reads
/// (the macOS panel's).
#[cfg(any(target_os = "macos", test))]
pub(crate) mod geometry;

/// Whether the floater is shown: it outlives the page that shows it, so
/// the next page reads it back.
static SHOWN: AtomicBool = AtomicBool::new(false);

/// Whether the floater is shown ([`NotchFloater`] keeps it so).
pub(crate) fn shown() -> bool {
    SHOWN.load(Ordering::Relaxed)
}

#[cfg(target_os = "macos")]
pub(crate) fn set_shown(shown: bool) {
    SHOWN.store(shown, Ordering::Relaxed);
}

/// The props of [`NotchFloater`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct NotchFloaterProps {
    /// Whether the floater is shown over the notch.
    pub shown: Prop<bool>,
}

/// The notch floater: a black panel folded over the screen's notch (a
/// pill under the menu bar on a screen without one) showing the time, which
/// opens to 420 points wide while the pointer is over it with the time,
/// the battery and the CPU load, refreshed every second. It draws nothing
/// of its own. Elsewhere than macOS it renders an empty view.
#[component]
pub fn NotchFloater(props: NotchFloaterProps) -> impl IntoElement {
    native(NOTCH)
        .prop("shown", move || JsonValue::from(props.shown.get()))
        .absolute()
        .w(px(0.0))
        .h(px(0.0))
}
