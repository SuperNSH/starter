//! The machine's own battery, output volume, display brightness, Wi-Fi and
//! low power mode, through each platform's API: IOKit, CoreAudio, CoreWLAN
//! and `NSProcessInfo` on macOS; `UIDevice`, `UIScreen` and
//! `AVAudioSession` on iOS; sysfs on Linux; `GetSystemPowerStatus` on
//! Windows. A `None` in a [`Reading`] is a value this machine does not
//! report; [`why_not`] says why. Bluetooth (IOBluetooth) and the Focus
//! status (Intents) raise privacy prompts, so they are read apart, on the
//! user's go-ahead. CPU, memory and network load come through `sysinfo`
//! ([`metrics`]).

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
pub mod metrics;
#[cfg(target_os = "windows")]
mod windows;

#[cfg(target_os = "ios")]
use ios as here;
#[cfg(target_os = "linux")]
use linux as here;
#[cfg(target_os = "macos")]
use macos as here;
#[cfg(target_os = "windows")]
use windows as here;

/// The battery: its charge from 0 to 100, and whether it is charging.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Battery {
    pub level: f32,
    pub charging: bool,
}

/// The default output's volume from 0 to 100, and its mute.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Volume {
    pub level: f32,
    pub muted: bool,
}

/// What the machine reports now. Levels are percentages.
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Reading {
    pub battery: Option<Battery>,
    pub volume: Option<Volume>,
    pub brightness: Option<f32>,
    pub wifi: Option<bool>,
    pub low_power: Option<bool>,
}

/// A paired Bluetooth device.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Paired {
    pub name: String,
    pub connected: bool,
}

/// The Bluetooth radio's power and the paired devices, connected first.
#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Bluetooth {
    pub powered: bool,
    pub devices: Vec<Paired>,
}

/// Whether the app may read the Focus status.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FocusAccess {
    /// Not asked yet: asking raises the system's prompt.
    NotAsked,
    Allowed,
    Denied,
    Restricted,
    /// The system has no Focus status API.
    Missing,
}

/// One of the values a [`Reading`] holds.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Value {
    Battery,
    Volume,
    Brightness,
    WiFi,
    LowPower,
}

/// A change to the machine.
#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Write {
    Volume(f32),
    Muted(bool),
    Brightness(f32),
    WiFi(bool),
}

/// The platform's name when this build runs on the system it was built
/// for: the headless tests run a macOS build as an iOS phone, and must
/// not read (or set) the host's volume.
pub fn platform() -> Option<&'static str> {
    use nsh_core::{platform::Os, prelude::os};
    match os() {
        Os::MacOs => cfg!(target_os = "macos").then_some("macOS"),
        Os::Ios => cfg!(target_os = "ios").then_some("iOS"),
        Os::Linux => cfg!(target_os = "linux").then_some("Linux"),
        Os::Windows => cfg!(target_os = "windows").then_some("Windows"),
        _ => None,
    }
}

/// What the machine reports now; all `None` where no platform source
/// exists.
pub fn read() -> Reading {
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

/// Applies `write`, or says why the system refused it.
pub fn write(write: Write) -> Result<(), String> {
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

/// Why [`read`] gives no `value` here.
pub fn why_not(value: Value) -> &'static str {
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

/// Whether [`bluetooth`] raises a privacy prompt here: only call it on
/// the user's go-ahead.
pub const BLUETOOTH_PROMPTS: bool = cfg!(target_os = "macos");

/// The Bluetooth radio and its paired devices, or why not. On macOS the
/// first call raises the Bluetooth privacy prompt.
pub fn bluetooth() -> Result<Bluetooth, &'static str> {
    #[cfg(target_os = "macos")]
    {
        bluetooth::read()
    }
    #[cfg(not(target_os = "macos"))]
    {
        Err("This platform gives apps no public Bluetooth radio state")
    }
}

/// Whether the app may read the Focus status; never prompts.
pub fn focus_access() -> FocusAccess {
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        focus::access()
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        FocusAccess::Missing
    }
}

/// Asks for the Focus status: the system prompts once; read the answer
/// back with [`focus_access`].
pub fn ask_focus() {
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    focus::ask();
}

/// Whether a Focus is on, once [`focus_access`] allows it.
pub fn focused() -> Option<bool> {
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    {
        focus::focused()
    }
    #[cfg(not(any(target_os = "macos", target_os = "ios")))]
    {
        None
    }
}

/// What [`read`] uses for `value` that is not a public API, if anything.
pub fn private_api(value: Value) -> Option<&'static str> {
    (cfg!(target_os = "macos") && value == Value::Brightness).then_some(
        "Read and set through the private DisplayServices framework, loaded at run time: not App Store safe.",
    )
}
