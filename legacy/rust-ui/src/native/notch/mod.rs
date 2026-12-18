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

pub const BRIDGE: &str = "starter.notch";

static SHOWN: AtomicBool = AtomicBool::new(false);

pub fn shown() -> bool {
    SHOWN.load(Ordering::Relaxed)
}

pub fn available() -> bool {
    cfg!(target_os = "macos") && nsh_core::prelude::os() == nsh_core::platform::Os::MacOs
}
