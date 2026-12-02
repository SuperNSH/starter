//! The machine's own controls as a [`SystemSource`]: what
//! `native::system` reports is Supported and refreshed on every tick.
//! Bluetooth (macOS) and the Focus status raise privacy prompts, so each
//! waits as [`Capability::Ask`] until the user's press; both are read only.

use super::source::{Capability, Control, Device, Simulated, SystemOp, SystemSource, SystemState};
use crate::native::system::{self, Bluetooth, FocusAccess, Reading, Value, Write};

/// The calls the source makes: `native::system`'s, or a test's.
#[derive(Clone, Copy)]
pub(crate) struct Calls {
    pub read: fn() -> Reading,
    pub write: fn(Write) -> Result<(), String>,
    pub why_not: fn(Value) -> &'static str,
    pub private_api: fn(Value) -> Option<&'static str>,
    /// Whether `bluetooth` prompts, and so waits for the go-ahead.
    pub bluetooth_prompts: bool,
    pub bluetooth: fn() -> Result<Bluetooth, &'static str>,
    pub focus_access: fn() -> FocusAccess,
    pub ask_focus: fn(),
    pub focused: fn() -> Option<bool>,
}

const NATIVE: Calls = Calls {
    read: system::read,
    write: system::write,
    why_not: system::why_not,
    private_api: system::private_api,
    bluetooth_prompts: system::BLUETOOTH_PROMPTS,
    bluetooth: system::bluetooth,
    focus_access: system::focus_access,
    ask_focus: system::ask_focus,
    focused: system::focused,
};

const FOCUS_DENIED: &str =
    "Focus status access was denied: allow it for this app in the system's privacy settings";
const FOCUS_RESTRICTED: &str = "Focus status is restricted here: a device policy, or a build without the Communication Notifications capability";
const FOCUS_MISSING: &str =
    "This system has no public Focus status API (macOS 12 and iOS 15 have one)";
const READ_ONLY: &str = "The system gives apps this value to read, not to set";

pub(crate) struct Platform {
    name: &'static str,
    calls: Calls,
    /// The first reading fixes the capabilities: a row does not change
    /// its badge while the page is up.
    first: Reading,
    now: Reading,
    simulated: Simulated,
    /// `None` until the user allows the read.
    bluetooth: Option<Result<Bluetooth, &'static str>>,
    focus: FocusAccess,
    focused: Option<bool>,
}

impl Platform {
    /// The source for this machine, when the build runs where it was built
    /// for and tests have not asked for the simulated one.
    pub(crate) fn here() -> Option<Platform> {
        if crate::services::system::simulated_for_process() {
            return None;
        }
        Some(Platform::with(system::platform()?, NATIVE))
    }

    pub(crate) fn with(name: &'static str, calls: Calls) -> Platform {
        let first = (calls.read)();
        let mut platform = Platform {
            name,
            calls,
            first,
            now: first,
            simulated: Simulated::new(),
            bluetooth: (!calls.bluetooth_prompts).then(|| (calls.bluetooth)()),
            focus: FocusAccess::Missing,
            focused: None,
        };
        platform.refresh_focus();
        platform
    }

    fn refresh_focus(&mut self) {
        self.focus = (self.calls.focus_access)();
        if self.focus == FocusAccess::Allowed {
            self.focused = (self.calls.focused)().or(self.focused);
        }
    }

    fn reported(&self, value: Value) -> bool {
        let r = &self.first;
        match value {
            Value::Battery => r.battery.is_some(),
            Value::Volume => r.volume.is_some(),
            Value::Brightness => r.brightness.is_some(),
            Value::WiFi => r.wifi.is_some(),
            Value::LowPower => r.low_power.is_some(),
        }
    }

    /// Reads again, keeping the last value of anything that stopped
    /// answering.
    fn refresh(&mut self) {
        let next = (self.calls.read)();
        let now = &mut self.now;
        now.battery = next.battery.or(now.battery);
        now.volume = next.volume.or(now.volume);
        now.brightness = next.brightness.or(now.brightness);
        now.wifi = next.wifi.or(now.wifi);
        now.low_power = next.low_power.or(now.low_power);
        // Once read, Bluetooth follows the radio; a failed read keeps the
        // last answer.
        if let Some(Ok(last)) = &mut self.bluetooth
            && let Ok(next) = (self.calls.bluetooth)()
        {
            *last = next;
        }
        self.refresh_focus();
    }

    fn write(&mut self, value: Value, write: Write) -> Result<(), String> {
        if !self.reported(value) {
            return Err((self.calls.why_not)(value).to_owned());
        }
        let done = (self.calls.write)(write);
        self.refresh();
        done
    }
}

fn value_of(control: Control) -> Option<Value> {
    match control {
        Control::Battery => Some(Value::Battery),
        Control::Volume => Some(Value::Volume),
        Control::Brightness => Some(Value::Brightness),
        Control::WiFi => Some(Value::WiFi),
        Control::LowPower => Some(Value::LowPower),
        Control::Bluetooth | Control::DoNotDisturb => None,
    }
}

impl SystemSource for Platform {
    fn name(&self) -> &'static str {
        self.name
    }

    fn note(&self) -> &'static str {
        "Rows marked Supported are this machine's own values, read again every second; Simulated rows are stand-ins the system gives an app no access to."
    }

    fn capability(&self, control: Control) -> Capability {
        match (control, value_of(control)) {
            (Control::Bluetooth, _) => match self.bluetooth {
                None => Capability::Ask,
                Some(Ok(_)) => Capability::Supported,
                Some(Err(reason)) => Capability::Unavailable(reason),
            },
            (Control::DoNotDisturb, _) => match self.focus {
                FocusAccess::NotAsked => Capability::Ask,
                FocusAccess::Allowed => Capability::Supported,
                FocusAccess::Denied => Capability::Unavailable(FOCUS_DENIED),
                FocusAccess::Restricted => Capability::Unavailable(FOCUS_RESTRICTED),
                FocusAccess::Missing => Capability::Unavailable(FOCUS_MISSING),
            },
            (_, Some(value)) if self.reported(value) => Capability::Supported,
            (_, Some(value)) => Capability::Unavailable((self.calls.why_not)(value)),
            (_, None) => Capability::Simulated,
        }
    }

    fn hint(&self, control: Control) -> Option<&'static str> {
        let value = value_of(control).filter(|v| self.reported(*v))?;
        (self.calls.private_api)(value)
    }

    fn allow(&mut self, control: Control) {
        match control {
            Control::Bluetooth => self.bluetooth = Some((self.calls.bluetooth)()),
            Control::DoNotDisturb => {
                (self.calls.ask_focus)();
                self.refresh_focus();
            }
            _ => {}
        }
    }

    fn paired(&self) -> Vec<Device> {
        let Some(Ok(bluetooth)) = &self.bluetooth else {
            return Vec::new();
        };
        bluetooth
            .devices
            .iter()
            .map(|d| Device {
                name: d.name.clone(),
                connected: d.connected,
            })
            .collect()
    }

    fn read(&self) -> SystemState {
        let mut s = self.simulated.read();
        let r = &self.now;
        if let Some(b) = r.battery {
            s.battery = b.level;
            s.charging = b.charging;
        }
        if let Some(v) = r.volume {
            s.volume = v.level;
            s.muted = v.muted;
        }
        s.brightness = r.brightness.unwrap_or(s.brightness);
        s.wifi = r.wifi.unwrap_or(s.wifi);
        s.low_power = r.low_power.unwrap_or(s.low_power);
        if let Some(Ok(bluetooth)) = &self.bluetooth {
            s.bluetooth = bluetooth.powered;
        }
        s.dnd = self.focused.unwrap_or(s.dnd);
        s
    }

    fn apply(&mut self, op: SystemOp) -> Result<(), String> {
        match op {
            SystemOp::Volume(v) => {
                self.write(Value::Volume, Write::Volume(v))?;
                // Raising the volume unmutes, as the menu bar slider does.
                if v > 0.0 && self.now.volume.is_some_and(|v| v.muted) {
                    self.write(Value::Volume, Write::Muted(false))?;
                }
                Ok(())
            }
            SystemOp::Muted(on) => self.write(Value::Volume, Write::Muted(on)),
            SystemOp::Brightness(v) => self.write(Value::Brightness, Write::Brightness(v)),
            SystemOp::WiFi(on) => self.write(Value::WiFi, Write::WiFi(on)),
            SystemOp::Charging(_) => {
                Err("The charger is plugged in by hand; the app can only read it".to_owned())
            }
            SystemOp::Bluetooth(_) | SystemOp::DoNotDisturb(_) => Err(READ_ONLY.to_owned()),
        }
    }

    // The stand-ins for unreported values hold still: a real machine with
    // no battery must not show one draining.
    fn tick(&mut self, _seconds: f32) {
        self.refresh();
    }
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};

    use super::*;
    use crate::native::system::{Battery, Paired, Volume};

    /// The fake machine's volume, in percent, as the last write left it.
    static VOLUME: AtomicU32 = AtomicU32::new(40);
    /// Whether the fake Bluetooth was read (the real read prompts).
    static BLUETOOTH_READ: AtomicBool = AtomicBool::new(false);
    /// Whether the fake Focus access was asked for.
    static FOCUS_ASKED: AtomicBool = AtomicBool::new(false);

    fn read() -> Reading {
        Reading {
            battery: Some(Battery {
                level: 81.0,
                charging: true,
            }),
            volume: Some(Volume {
                level: VOLUME.load(Ordering::Relaxed) as f32,
                muted: false,
            }),
            brightness: Some(55.0),
            ..Reading::default()
        }
    }

    fn write(write: Write) -> Result<(), String> {
        match write {
            Write::Volume(v) => {
                VOLUME.store(v as u32, Ordering::Relaxed);
                Ok(())
            }
            _ => Err("refused".to_owned()),
        }
    }

    fn why_not(_: Value) -> &'static str {
        "not on this machine"
    }

    fn private_api(value: Value) -> Option<&'static str> {
        (value == Value::Brightness).then_some("private")
    }

    fn bluetooth() -> Result<Bluetooth, &'static str> {
        BLUETOOTH_READ.store(true, Ordering::Relaxed);
        Ok(Bluetooth {
            powered: true,
            devices: vec![Paired {
                name: "Keyboard".to_owned(),
                connected: true,
            }],
        })
    }

    fn focus_access() -> FocusAccess {
        if FOCUS_ASKED.load(Ordering::Relaxed) {
            FocusAccess::Allowed
        } else {
            FocusAccess::NotAsked
        }
    }

    fn ask_focus() {
        FOCUS_ASKED.store(true, Ordering::Relaxed);
    }

    fn focused() -> Option<bool> {
        FOCUS_ASKED.load(Ordering::Relaxed).then_some(true)
    }

    const FAKE: Calls = Calls {
        read,
        write,
        why_not,
        private_api,
        bluetooth_prompts: true,
        bluetooth,
        focus_access,
        ask_focus,
        focused,
    };

    #[test]
    fn a_value_the_machine_does_not_report_does_not_move() {
        fn desktop() -> Reading {
            Reading::default()
        }
        let mut p = Platform::with(
            "Fake",
            Calls {
                read: desktop,
                ..FAKE
            },
        );
        let before = p.read().battery;
        p.tick(600.0);
        assert_eq!(
            p.read().battery,
            before,
            "a machine with no battery drained"
        );
    }

    #[test]
    fn reported_values_are_supported_and_the_rest_say_why_not() {
        let p = Platform::with("Fake", FAKE);
        assert_eq!(p.capability(Control::Battery), Capability::Supported);
        assert_eq!(p.capability(Control::Volume), Capability::Supported);
        assert_eq!(
            p.capability(Control::WiFi),
            Capability::Unavailable("not on this machine")
        );
        assert_eq!(p.hint(Control::Brightness), Some("private"));
        assert_eq!(p.hint(Control::Volume), None);
        let s = p.read();
        assert_eq!((s.battery, s.charging), (81.0, true));
    }

    #[test]
    fn writes_reach_the_machine_and_refusals_carry_their_reason() {
        let mut p = Platform::with("Fake", FAKE);
        p.apply(SystemOp::Volume(65.0)).unwrap();
        assert_eq!(p.read().volume, 65.0);
        assert_eq!(
            p.apply(SystemOp::WiFi(false)),
            Err("not on this machine".to_owned())
        );
        assert!(p.apply(SystemOp::Charging(false)).is_err());
        assert!(p.apply(SystemOp::Bluetooth(true)).is_err());
    }

    #[test]
    fn the_prompting_reads_wait_for_the_go_ahead() {
        let mut p = Platform::with("Fake", FAKE);
        p.tick(1.0);
        assert!(!BLUETOOTH_READ.load(Ordering::Relaxed));
        assert!(!FOCUS_ASKED.load(Ordering::Relaxed));
        assert_eq!(p.capability(Control::Bluetooth), Capability::Ask);
        assert_eq!(p.capability(Control::DoNotDisturb), Capability::Ask);
        assert!(p.paired().is_empty());

        p.allow(Control::Bluetooth);
        assert_eq!(p.capability(Control::Bluetooth), Capability::Supported);
        assert!(p.read().bluetooth);
        assert_eq!(p.paired()[0].name, "Keyboard");

        p.allow(Control::DoNotDisturb);
        assert_eq!(p.capability(Control::DoNotDisturb), Capability::Supported);
        assert!(p.read().dnd);
    }

    #[test]
    fn focus_refusals_and_a_missing_api_say_why() {
        fn denied() -> FocusAccess {
            FocusAccess::Denied
        }
        fn missing() -> FocusAccess {
            FocusAccess::Missing
        }
        let p = Platform::with(
            "Fake",
            Calls {
                focus_access: denied,
                ..FAKE
            },
        );
        assert_eq!(
            p.capability(Control::DoNotDisturb),
            Capability::Unavailable(FOCUS_DENIED)
        );
        let p = Platform::with(
            "Fake",
            Calls {
                focus_access: missing,
                ..FAKE
            },
        );
        assert_eq!(
            p.capability(Control::DoNotDisturb),
            Capability::Unavailable(FOCUS_MISSING)
        );
    }
}
