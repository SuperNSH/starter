//! Linux: the battery from `/sys/class/power_supply` and the backlight
//! from `/sys/class/backlight`, in plain Rust. Volume and Wi-Fi need
//! PulseAudio/PipeWire and NetworkManager over D-Bus, which this starter
//! does not link.

use super::Battery;

/// A battery from its `capacity` and `status` files (`"72\n"`,
/// `"Charging\n"`).
pub(super) fn parse_battery(capacity: &str, status: &str) -> Option<Battery> {
    let level: f32 = capacity.trim().parse().ok()?;
    let charging = matches!(status.trim(), "Charging" | "Full");
    Some(Battery {
        level: level.clamp(0.0, 100.0),
        charging,
    })
}

/// A backlight's level in percent from its `brightness` and
/// `max_brightness` files.
pub(super) fn parse_brightness(brightness: &str, max: &str) -> Option<f32> {
    let now: f32 = brightness.trim().parse().ok()?;
    let max: f32 = max.trim().parse().ok()?;
    (max > 0.0).then(|| (now * 100.0 / max).clamp(0.0, 100.0))
}

/// The raw value to write for `percent` on a backlight whose top is `max`.
pub(super) fn brightness_raw(percent: f32, max: &str) -> Option<u64> {
    let max: f64 = max.trim().parse().ok()?;
    (percent.is_finite() && max > 0.0)
        .then(|| (f64::from(percent.clamp(0.0, 100.0)) * max / 100.0).round() as u64)
}

#[cfg(target_os = "linux")]
mod sysfs {
    use std::{fs, path::PathBuf};

    use super::super::{Reading, Value, Write};
    use super::{brightness_raw, parse_battery, parse_brightness};

    /// The first entry of `class` whose `type` file reads `kind` (any
    /// entry when `kind` is `None`).
    fn first(class: &str, kind: Option<&str>) -> Option<PathBuf> {
        let mut entries: Vec<PathBuf> = fs::read_dir(format!("/sys/class/{class}"))
            .ok()?
            .filter_map(|e| e.ok().map(|e| e.path()))
            .collect();
        entries.sort();
        entries.into_iter().find(|p| {
            kind.is_none_or(|k| fs::read_to_string(p.join("type")).is_ok_and(|t| t.trim() == k))
        })
    }

    fn file(dir: &std::path::Path, name: &str) -> Option<String> {
        fs::read_to_string(dir.join(name)).ok()
    }

    pub(in super::super) fn read() -> Reading {
        let battery = first("power_supply", Some("Battery")).and_then(|d| {
            parse_battery(
                &file(&d, "capacity")?,
                &file(&d, "status").unwrap_or_default(),
            )
        });
        let brightness = first("backlight", None)
            .and_then(|d| parse_brightness(&file(&d, "brightness")?, &file(&d, "max_brightness")?));
        Reading {
            battery,
            brightness,
            ..Reading::default()
        }
    }

    pub(in super::super) fn write(write: Write) -> Result<(), String> {
        match write {
            Write::Brightness(percent) => {
                let dir = first("backlight", None).ok_or(why_not(Value::Brightness))?;
                let max = file(&dir, "max_brightness").ok_or("The backlight has no maximum")?;
                let raw = brightness_raw(percent, &max).ok_or("Not a brightness level")?;
                fs::write(dir.join("brightness"), raw.to_string())
                    .map_err(|e| format!("Writing the backlight needs a udev rule or root ({e})"))
            }
            Write::Volume(_) | Write::Muted(_) => Err(why_not(Value::Volume).to_owned()),
            Write::WiFi(_) => Err(why_not(Value::WiFi).to_owned()),
        }
    }

    pub(in super::super) fn why_not(value: Value) -> &'static str {
        match value {
            Value::Battery => "No battery in /sys/class/power_supply",
            Value::Brightness => "No backlight in /sys/class/backlight",
            Value::Volume => "Volume needs PulseAudio or PipeWire over D-Bus, not linked here",
            Value::WiFi => "Wi-Fi needs NetworkManager over D-Bus, not linked here",
            Value::LowPower => "Power profiles need power-profiles-daemon over D-Bus",
        }
    }
}

#[cfg(target_os = "linux")]
pub(super) use sysfs::{read, why_not, write};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_battery_reads_its_capacity_and_status() {
        assert_eq!(
            parse_battery("72\n", "Discharging\n"),
            Some(Battery {
                level: 72.0,
                charging: false
            })
        );
        assert!(parse_battery("100\n", "Full\n").is_some_and(|b| b.charging));
        assert!(parse_battery("41", "Charging").is_some_and(|b| b.charging));
        assert_eq!(parse_battery("n/a", "Charging"), None);
    }

    #[test]
    fn a_backlight_reads_as_a_percentage_of_its_maximum() {
        assert_eq!(parse_brightness("19200\n", "96000\n"), Some(20.0));
        assert_eq!(parse_brightness("5", "0"), None);
        assert_eq!(parse_brightness("", "255"), None);
        assert_eq!(brightness_raw(50.0, "96000\n"), Some(48000));
        assert_eq!(brightness_raw(140.0, "255"), Some(255));
        assert_eq!(brightness_raw(f32::NAN, "255"), None);
    }
}
