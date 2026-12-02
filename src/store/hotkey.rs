//! Whether the system took the app's system-wide shortcut (`shell::tray`
//! registers it), so diagnostics can say so.

use nsh_core::prelude::*;

/// What became of the registration.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum HotkeyStatus {
    /// Not asked for on this platform, or not answered yet.
    #[default]
    NotRegistered,
    /// The system took it.
    Registered,
    /// The system refused it: another app holds it, or there is no desktop.
    Refused,
}

impl HotkeyStatus {
    /// Its name as diagnostics show it, lower case.
    pub fn as_str(self) -> &'static str {
        match self {
            HotkeyStatus::NotRegistered => "not registered",
            HotkeyStatus::Registered => "registered",
            HotkeyStatus::Refused => "refused",
        }
    }
}

/// The registration's answer, with the keystroke it was for.
#[derive(Clone, Default, PartialEq)]
struct Hotkey {
    keystroke: &'static str,
    status: HotkeyStatus,
}

/// Records the system's answer for `keystroke`.
pub fn set_status(keystroke: &'static str, status: HotkeyStatus) {
    global::<Hotkey>().set(Hotkey { keystroke, status });
}

/// The keystroke asked for (empty until one was) and its status. Tracked.
pub fn status() -> (&'static str, HotkeyStatus) {
    global::<Hotkey>().with(|h| (h.keystroke, h.status))
}
