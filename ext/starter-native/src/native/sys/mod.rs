//! The system readers, per target: the CoreAudio, IOKit, CoreWLAN, UIKit,
//! Win32 and sysfs calls behind `System`, with their pure parsing beside
//! them.

#[cfg(target_os = "macos")]
mod bluetooth;
#[cfg(target_os = "macos")]
mod display;
#[cfg(any(target_os = "macos", target_os = "ios"))]
mod focus;
#[cfg(target_os = "ios")]
mod ios;
#[cfg(any(target_os = "linux", test))]
mod linux;
#[cfg(target_os = "macos")]
mod macos;
#[cfg(target_os = "windows")]
mod windows;

#[cfg(target_os = "ios")]
use ios as here;
#[cfg(any(target_os = "macos", target_os = "ios"))]
mod usage;
#[cfg(target_os = "linux")]
use linux as here;
#[cfg(target_os = "macos")]
use macos as here;
#[cfg(target_os = "windows")]
use windows as here;

use nsh_core::{platform::Os, prelude::try_os};

use crate::system::{Bluetooth, FocusAccess, Reading, SystemValue, Write};

/// Reading the Bluetooth radio shows the system's prompt on macOS (the
/// `IOBluetooth` access prompt): the page asks before the first read.
pub(crate) const BLUETOOTH_PROMPTS: bool = cfg!(target_os = "macos");

/// The platform whose readers are compiled in, where the app runs on it:
/// `"macOS"`, `"iOS"`, `"Linux"` or `"Windows"`.
pub(crate) fn platform_name() -> Option<&'static str> {
    let host = try_os().unwrap_or(match std::env::consts::OS {
        "macos" => Os::MacOs,
        "ios" => Os::Ios,
        "android" => Os::Android,
        "linux" => Os::Linux,
        "windows" => Os::Windows,
        _ => Os::Web,
    });
    match host {
        Os::MacOs if cfg!(target_os = "macos") => Some("macOS"),
        Os::Ios if cfg!(target_os = "ios") => Some("iOS"),
        Os::Linux if cfg!(target_os = "linux") => Some("Linux"),
        Os::Windows if cfg!(target_os = "windows") => Some("Windows"),
        _ => None,
    }
}

pub(crate) fn read() -> Reading {
    #[cfg(any(
        target_os = "macos",
        target_os = "ios",
        target_os = "linux",
        target_os = "windows"
    ))]
    {
        here::read()
    }
    #[cfg(not(any(
        target_os = "macos",
        target_os = "ios",
        target_os = "linux",
        target_os = "windows"
    )))]
    {
        Reading::default()
    }
}

pub(crate) fn write(write: Write) -> Result<(), String> {
    #[cfg(any(
        target_os = "macos",
        target_os = "ios",
        target_os = "linux",
        target_os = "windows"
    ))]
    {
        here::write(write)
    }
    #[cfg(not(any(
        target_os = "macos",
        target_os = "ios",
        target_os = "linux",
        target_os = "windows"
    )))]
    {
        let _ = write;
        Err("This platform has no system source".to_owned())
    }
}

pub(crate) fn why_not(value: SystemValue) -> &'static str {
    #[cfg(any(
        target_os = "macos",
        target_os = "ios",
        target_os = "linux",
        target_os = "windows"
    ))]
    {
        here::why_not(value)
    }
    #[cfg(not(any(
        target_os = "macos",
        target_os = "ios",
        target_os = "linux",
        target_os = "windows"
    )))]
    {
        let _ = value;
        "This platform has no system source"
    }
}

pub(crate) fn bluetooth() -> Result<Bluetooth, &'static str> {
    #[cfg(target_os = "macos")]
    {
        bluetooth::read()
    }
    #[cfg(not(target_os = "macos"))]
    {
        Err("This platform gives apps no public Bluetooth radio state")
    }
}

pub(crate) fn focus_access() -> FocusAccess {
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        focus::access()
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        FocusAccess::Missing
    }
}

pub(crate) fn ask_focus() {
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    focus::ask();
}

pub(crate) fn focused() -> Option<bool> {
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        focus::focused()
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        None
    }
}

pub(crate) fn speech_described() -> bool {
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        usage::SPEECH.granted()
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        true
    }
}

pub(crate) fn private_api(value: SystemValue) -> Option<&'static str> {
    (cfg!(target_os = "macos") && value == SystemValue::Brightness).then_some(
        "Read and set through the private DisplayServices framework, loaded at run time: not App Store safe.",
    )
}
