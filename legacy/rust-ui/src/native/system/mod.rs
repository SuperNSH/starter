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

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Battery {
    pub level: f32,
    pub charging: bool,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Volume {
    pub level: f32,
    pub muted: bool,
}

#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Reading {
    pub battery: Option<Battery>,
    pub volume: Option<Volume>,
    pub brightness: Option<f32>,
    pub wifi: Option<bool>,
    pub low_power: Option<bool>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Paired {
    pub name: String,
    pub connected: bool,
}

#[derive(Clone, Debug, Default, PartialEq, Eq)]
pub struct Bluetooth {
    pub powered: bool,
    pub devices: Vec<Paired>,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum FocusAccess {
    NotAsked,
    Allowed,
    Denied,
    Restricted,
    Missing,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Value {
    Battery,
    Volume,
    Brightness,
    WiFi,
    LowPower,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub enum Write {
    Volume(f32),
    Muted(bool),
    Brightness(f32),
    WiFi(bool),
}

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

pub const BLUETOOTH_PROMPTS: bool = cfg!(target_os = "macos");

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

pub fn ask_focus() {
    #[cfg(any(target_os = "macos", target_os = "ios"))]
    focus::ask();
}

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

pub fn private_api(value: Value) -> Option<&'static str> {
    (cfg!(target_os = "macos") && value == Value::Brightness).then_some(
        "Read and set through the private DisplayServices framework, loaded at run time: not App Store safe.",
    )
}
