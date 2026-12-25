//! `System`: the machine's battery, volume, brightness, Wi-Fi, low power
//! mode, Bluetooth radio and Focus state, read on demand or watched live.

use std::{rc::Rc, time::Duration};

use nsh_core::prelude::*;

use crate::native::sys;

pub(crate) mod metrics;

pub use metrics::Sample;
use metrics::Sampler;

/// The battery: how full it is and whether it is charging.
#[derive(Clone, Copy, Debug, PartialEq, JsObject)]
pub struct Battery {
    /// How full, from 0 to 100.
    pub level: f32,
    /// Plugged in and charging.
    pub charging: bool,
}

/// The output volume.
#[derive(Clone, Copy, Debug, PartialEq, JsObject)]
pub struct Volume {
    /// How loud, from 0 to 100.
    pub level: f32,
    /// Muted.
    pub muted: bool,
}

/// What the machine reports at one moment: each field null where the
/// machine has no such thing or does not say.
#[derive(Clone, Copy, Debug, Default, PartialEq, JsObject)]
pub struct Reading {
    /// The internal battery.
    pub battery: Option<Battery>,
    /// The default output device's volume.
    pub volume: Option<Volume>,
    /// The built-in display's brightness, from 0 to 100.
    pub brightness: Option<f32>,
    /// Whether the Wi-Fi radio is on.
    pub wifi: Option<bool>,
    /// Whether low power mode is on.
    pub low_power: Option<bool>,
}

/// A device paired over Bluetooth.
#[derive(Clone, Debug, PartialEq, Eq, JsObject)]
pub struct Paired {
    /// Its name.
    pub name: String,
    /// Connected now.
    pub connected: bool,
}

/// The Bluetooth radio and the devices paired to it.
#[derive(Clone, Debug, Default, PartialEq, Eq, JsObject)]
pub struct Bluetooth {
    /// Whether the radio is on.
    pub powered: bool,
    /// The paired devices, connected ones first, then by name.
    pub devices: Vec<Paired>,
}

/// Whether the app may read the Focus state.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PropEnum)]
pub enum FocusAccess {
    /// Not asked yet: `askFocus` shows the system's prompt.
    NotAsked,
    /// Allowed.
    Allowed,
    /// The person refused.
    Denied,
    /// The system refuses (parental controls).
    Restricted,
    /// The platform has no Focus API, or the app's Info.plist has no
    /// `NSFocusStatusUsageDescription`.
    Missing,
}

/// A value the machine reports and the app may set.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PropEnum)]
pub enum SystemValue {
    /// The battery level (read only).
    Battery,
    /// The output volume.
    Volume,
    /// The display brightness.
    Brightness,
    /// The Wi-Fi radio.
    Wifi,
    /// Low power mode (read only).
    LowPower,
}

/// What the app sets.
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) enum Write {
    Volume(f32),
    Muted(bool),
    Brightness(f32),
    Wifi(bool),
}

/// The machine's state, read when asked or watched.
#[module]
pub struct System;

#[module]
impl System {
    /// Whether the CPU, memory and network load are read live here (macOS,
    /// Windows and Linux); elsewhere they are simulated.
    pub const METRICS_SUPPORTED: bool = metrics::SUPPORTED;

    /// Reading the Bluetooth radio may show the system's prompt here
    /// (macOS): ask the person first.
    pub const BLUETOOTH_PROMPTS: bool = sys::BLUETOOTH_PROMPTS;

    /// The platform whose readers are compiled in: `"macOS"`, `"iOS"`,
    /// `"Linux"` or `"Windows"`; null elsewhere. Answered at any call
    /// site, a component's render included (it reads no signal).
    pub fn platform() -> Option<String> {
        sys::platform_name().map(str::to_owned)
    }

    /// Reads the machine now: each field null where the machine reports
    /// nothing (`whyNot` says why).
    pub fn read() -> Reading {
        sys::read()
    }

    /// Sets the output volume to `level` (0 to 100); throws with the
    /// reason when the machine cannot.
    pub fn set_volume(level: f32) -> Result<(), String> {
        sys::write(Write::Volume(level))
    }

    /// Mutes or unmutes the output; throws with the reason when the
    /// machine cannot.
    pub fn set_muted(muted: bool) -> Result<(), String> {
        sys::write(Write::Muted(muted))
    }

    /// Sets the display brightness to `level` (0 to 100); throws with the
    /// reason when the machine cannot.
    pub fn set_brightness(level: f32) -> Result<(), String> {
        sys::write(Write::Brightness(level))
    }

    /// Switches the Wi-Fi radio on or off; throws with the reason when the
    /// machine cannot.
    pub fn set_wifi(on: bool) -> Result<(), String> {
        sys::write(Write::Wifi(on))
    }

    /// Why the machine reports no `value` (or cannot set it).
    pub fn why_not(value: SystemValue) -> String {
        sys::why_not(value).to_owned()
    }

    /// The private API `value` is read or set through, where it is
    /// (`brightness` on macOS: not App Store safe); null for a public one.
    pub fn private_api(value: SystemValue) -> Option<String> {
        sys::private_api(value).map(str::to_owned)
    }

    /// The Bluetooth radio and the devices paired to it, newest
    /// connection first; throws with the reason when there is no radio or
    /// access to it was denied. May prompt, where `BLUETOOTH_PROMPTS`.
    pub fn bluetooth() -> Result<Bluetooth, String> {
        sys::bluetooth().map_err(str::to_owned)
    }

    /// Whether the app may read the Focus state.
    pub fn focus_access() -> FocusAccess {
        sys::focus_access()
    }

    /// Asks to read the Focus state: the system prompts the person where
    /// it does; `focusAccess` tells the answer afterwards.
    pub fn ask_focus() {
        sys::ask_focus();
    }

    /// Whether a Focus is on; null until access is granted or when the
    /// platform cannot say.
    pub fn focused() -> Option<bool> {
        sys::focused()
    }

    /// Whether the app's Info.plist explains speech recognition: macOS and
    /// iOS end an app that asks for it without the text, as a development
    /// build on macOS would. True on the other platforms.
    pub fn speech_described() -> bool {
        sys::speech_described()
    }

    /// Why `METRICS_SUPPORTED` is false here, for the page's note.
    pub fn metrics_why_not() -> String {
        metrics::why_not().to_owned()
    }

    /// Calls `reading` with what the machine reports now and again every
    /// second, until the returned function is called or what called
    /// `watch` goes (a component). Each reading is the machine's own: a
    /// value it stops reporting is null there, not the last one.
    pub fn watch(#[args(reading)] listener: Callback<Reading>, cx: CallCx<'_>) -> Stop {
        let stopper = Rc::new(Stopper::default());
        let cleanup = cx.on_cleanup({
            let stopper = Rc::downgrade(&stopper);
            move || {
                if let Some(stopper) = stopper.upgrade() {
                    stopper.stop();
                }
            }
        });
        cx.start({
            let stopper = stopper.clone();
            async move {
                listener.post(sys::read());
                while !stopper.stopped.get() {
                    timer(Duration::from_secs(1)).await;
                    if stopper.stopped.get() {
                        break;
                    }
                    listener.post(sys::read());
                }
                // An owner that lives long must not collect one cleanup per watch.
                cleanup.release();
            }
        });
        Stop::new(move || stopper.stop())
    }

    /// Reads the CPU, memory and network load off the engine's thread and
    /// calls `sample` with each half second's average, until the returned
    /// function is called or what called `watchMetrics` goes. Nothing
    /// comes where `METRICS_SUPPORTED` is false.
    pub fn watch_metrics(#[args(sample)] listener: Callback<Sample>, cx: CallCx<'_>) -> Stop {
        let stopper = Rc::new(Stopper::default());
        let cleanup = cx.on_cleanup({
            let stopper = Rc::downgrade(&stopper);
            move || {
                if let Some(stopper) = stopper.upgrade() {
                    stopper.stop();
                }
            }
        });
        cx.start({
            let stopper = stopper.clone();
            async move {
                let sampler = Sampler::start();
                while !stopper.stopped.get() {
                    timer(Duration::from_millis(500)).await;
                    if stopper.stopped.get() {
                        break;
                    }
                    if let Some(sample) = sampler.as_ref().and_then(Sampler::take) {
                        listener.post(sample);
                    }
                }
                cleanup.release();
            }
        });
        Stop::new(move || stopper.stop())
    }
}

/// How a JS watch's stop reaches its task.
#[derive(Default)]
struct Stopper {
    stopped: std::cell::Cell<bool>,
}

impl Stopper {
    fn stop(&self) {
        self.stopped.set(true);
    }
}
