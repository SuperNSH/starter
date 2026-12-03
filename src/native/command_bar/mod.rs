mod rank;

pub use rank::{rank, score};

pub const BRIDGE: &str = "starter.command-bar";

pub const HOTKEY_LABEL: &str = "⌥Space";

#[cfg(target_os = "macos")]
mod macos;

#[cfg(target_os = "macos")]
pub use macos::register as register_macos;
