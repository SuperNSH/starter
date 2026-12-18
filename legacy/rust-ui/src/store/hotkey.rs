use nsh_core::prelude::*;

#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum HotkeyStatus {
    #[default]
    NotRegistered,
    Registered,
    Refused,
}

impl HotkeyStatus {
    pub fn as_str(self) -> &'static str {
        match self {
            HotkeyStatus::NotRegistered => "not registered",
            HotkeyStatus::Registered => "registered",
            HotkeyStatus::Refused => "refused",
        }
    }
}

#[derive(Clone, Default, PartialEq)]
struct Hotkey {
    keystroke: &'static str,
    status: HotkeyStatus,
}

pub fn set_status(keystroke: &'static str, status: HotkeyStatus) {
    global::<Hotkey>().set(Hotkey { keystroke, status });
}

pub fn status() -> (&'static str, HotkeyStatus) {
    global::<Hotkey>().with(|h| (h.keystroke, h.status))
}
