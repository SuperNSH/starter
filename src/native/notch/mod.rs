//! The notch floater (macOS): a borderless, non-activating AppKit panel
//! over the camera housing, or a pill top-center under the menu bar on a
//! Mac without one. Hovering it opens a strip with a clock, the battery
//! and the CPU load; leaving it folds it back. It outlives the page that
//! switched it on, so the switch reads [`shown`] when it mounts.
//!
//! A hidden native component (`BRIDGE`, prop `shown`) carries the switch
//! to AppKit on the main thread.

use std::sync::atomic::{AtomicBool, Ordering};

#[cfg(any(target_os = "macos", test))]
mod geometry;
#[cfg(target_os = "macos")]
mod macos;

#[cfg(target_os = "macos")]
pub(crate) use geometry::cpu_percent;
#[cfg(target_os = "macos")]
pub(crate) use macos::cpu_ticks;
#[cfg(target_os = "macos")]
pub use macos::register as register_macos;

/// The bridge's name among the native components.
pub const BRIDGE: &str = "starter.notch";

static SHOWN: AtomicBool = AtomicBool::new(false);

/// Whether the floater is up (it stays up when its page is left).
pub fn shown() -> bool {
    SHOWN.load(Ordering::Relaxed)
}

/// Whether this build draws the floater: a macOS build running on macOS.
pub fn available() -> bool {
    cfg!(target_os = "macos") && nsh_core::prelude::os() == nsh_core::platform::Os::MacOs
}
