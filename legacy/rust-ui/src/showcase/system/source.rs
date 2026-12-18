use rust_i18n::t;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Control {
    Battery,
    Volume,
    Brightness,
    WiFi,
    Bluetooth,
    DoNotDisturb,
    LowPower,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Capability {
    Supported,
    Simulated,
    Unavailable(&'static str),
    Ask,
}

impl Capability {
    pub(crate) fn label(self) -> &'static str {
        match self {
            Capability::Supported => "system.capability.supported",
            Capability::Simulated => "system.capability.simulated",
            Capability::Unavailable(_) => "system.capability.unavailable",
            Capability::Ask => "system.capability.ask",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct SystemState {
    pub battery: f32,
    pub charging: bool,
    pub volume: f32,
    pub muted: bool,
    pub brightness: f32,
    pub wifi: bool,
    pub bluetooth: bool,
    pub dnd: bool,
    pub low_power: bool,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub(crate) struct Device {
    pub name: String,
    pub connected: bool,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) enum SystemOp {
    Volume(f32),
    Muted(bool),
    Brightness(f32),
    WiFi(bool),
    Bluetooth(bool),
    DoNotDisturb(bool),
    Charging(bool),
}

pub(crate) trait SystemSource {
    fn name(&self) -> &'static str;
    fn note(&self) -> &'static str;
    fn capability(&self, control: Control) -> Capability;
    fn hint(&self, _control: Control) -> Option<&'static str> {
        None
    }
    fn allow(&mut self, control: Control);
    fn paired(&self) -> Vec<Device>;
    fn read(&self) -> SystemState;
    fn apply(&mut self, op: SystemOp) -> Result<(), String>;
    fn tick(&mut self, seconds: f32);
}

pub(crate) struct Simulated {
    state: SystemState,
    bluetooth_allowed: bool,
    dnd_allowed: bool,
}

impl Simulated {
    pub(crate) fn new() -> Self {
        Simulated {
            state: SystemState {
                battery: 72.0,
                charging: false,
                volume: 60.0,
                muted: false,
                brightness: 70.0,
                wifi: true,
                bluetooth: false,
                dnd: false,
                low_power: false,
            },
            bluetooth_allowed: false,
            dnd_allowed: false,
        }
    }
}

const CHARGE_PER_SECOND: f32 = 1.0;
const DRAIN_PER_SECOND: f32 = 0.2;

impl SystemSource for Simulated {
    fn name(&self) -> &'static str {
        "Simulated"
    }

    fn note(&self) -> &'static str {
        "system.source.simulated_note"
    }

    fn capability(&self, control: Control) -> Capability {
        match control {
            Control::LowPower => Capability::Unavailable("system.source.no_power_mode"),
            Control::Bluetooth if !self.bluetooth_allowed => Capability::Ask,
            Control::DoNotDisturb if !self.dnd_allowed => Capability::Ask,
            _ => Capability::Simulated,
        }
    }

    fn allow(&mut self, control: Control) {
        match control {
            Control::Bluetooth => self.bluetooth_allowed = true,
            Control::DoNotDisturb => self.dnd_allowed = true,
            _ => {}
        }
    }

    fn paired(&self) -> Vec<Device> {
        if !self.bluetooth_allowed {
            return Vec::new();
        }
        let device = |name: &str, connected| Device {
            name: name.to_owned(),
            connected,
        };
        vec![device("AirPods Pro", true), device("Magic Keyboard", false)]
    }

    fn read(&self) -> SystemState {
        self.state
    }

    fn apply(&mut self, op: SystemOp) -> Result<(), String> {
        let level = |v: f32| {
            if v.is_finite() {
                Ok(v.clamp(0.0, 100.0))
            } else {
                Err(t!("system.source.not_a_level", v = v).to_string())
            }
        };
        let asked = |allowed: bool| {
            if allowed {
                Ok(())
            } else {
                Err(t!("system.source.allow_first").to_string())
            }
        };
        match op {
            SystemOp::Bluetooth(_) => asked(self.bluetooth_allowed)?,
            SystemOp::DoNotDisturb(_) => asked(self.dnd_allowed)?,
            _ => {}
        }
        let s = &mut self.state;
        match op {
            SystemOp::Volume(v) => {
                s.volume = level(v)?;
                if s.volume > 0.0 {
                    s.muted = false;
                }
            }
            SystemOp::Muted(muted) => s.muted = muted,
            SystemOp::Brightness(v) => s.brightness = level(v)?,
            SystemOp::WiFi(on) => s.wifi = on,
            SystemOp::Bluetooth(on) => s.bluetooth = on,
            SystemOp::DoNotDisturb(on) => s.dnd = on,
            SystemOp::Charging(on) => s.charging = on,
        }
        Ok(())
    }

    fn tick(&mut self, seconds: f32) {
        let s = &mut self.state;
        s.battery = if s.charging {
            (s.battery + CHARGE_PER_SECOND * seconds).min(100.0)
        } else {
            (s.battery - DRAIN_PER_SECOND * seconds).max(0.0)
        };
    }
}

pub(crate) fn battery_line(state: &SystemState) -> String {
    let level = state.battery.round();
    match (state.charging, level >= 100.0) {
        (true, true) => format!("{level}% · {}", t!("system.source.full")),
        (true, false) => format!("{level}% · {}", t!("system.source.charging")),
        (false, _) => format!("{level}%"),
    }
}

pub(crate) fn volume_line(state: &SystemState) -> String {
    if state.muted || state.volume <= 0.0 {
        t!("system.source.muted").to_string()
    } else {
        format!("{}%", state.volume.round())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn levels_are_clamped_and_a_nan_is_refused() {
        let mut s = Simulated::new();
        s.apply(SystemOp::Volume(140.0)).unwrap();
        assert_eq!(s.read().volume, 100.0);
        s.apply(SystemOp::Brightness(-5.0)).unwrap();
        assert_eq!(s.read().brightness, 0.0);
        assert!(s.apply(SystemOp::Volume(f32::NAN)).is_err());
        assert_eq!(s.read().volume, 100.0);
    }

    #[test]
    fn raising_the_volume_unmutes() {
        let mut s = Simulated::new();
        s.apply(SystemOp::Muted(true)).unwrap();
        assert_eq!(volume_line(&s.read()), "Muted");
        s.apply(SystemOp::Volume(30.0)).unwrap();
        assert_eq!(volume_line(&s.read()), "30%");
    }

    #[test]
    fn the_battery_drains_and_charges_within_its_range() {
        let mut s = Simulated::new();
        s.tick(10.0);
        assert_eq!(battery_line(&s.read()), "70%");
        s.apply(SystemOp::Charging(true)).unwrap();
        s.tick(5.0);
        assert_eq!(battery_line(&s.read()), "75% · Charging");
        s.tick(100.0);
        assert_eq!(battery_line(&s.read()), "100% · Full");
    }

    #[test]
    fn bluetooth_and_dnd_wait_for_the_go_ahead() {
        let mut s = Simulated::new();
        assert_eq!(s.capability(Control::Bluetooth), Capability::Ask);
        assert!(s.paired().is_empty());
        assert!(s.apply(SystemOp::Bluetooth(true)).is_err());
        s.allow(Control::Bluetooth);
        assert_eq!(s.capability(Control::Bluetooth), Capability::Simulated);
        assert_eq!(s.paired().len(), 2);
        s.apply(SystemOp::Bluetooth(true)).unwrap();
        assert!(s.read().bluetooth);
        assert_eq!(s.capability(Control::DoNotDisturb), Capability::Ask);
    }

    #[test]
    fn low_power_is_unavailable_with_a_reason() {
        let s = Simulated::new();
        assert_eq!(s.capability(Control::Volume), Capability::Simulated);
        assert!(matches!(
            s.capability(Control::LowPower),
            Capability::Unavailable(reason) if !reason.is_empty()
        ));
    }
}
