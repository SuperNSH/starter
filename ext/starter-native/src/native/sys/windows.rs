//! Windows: the battery and the power status, from `GetSystemPowerStatus`.

use windows_sys::Win32::System::Power::{GetSystemPowerStatus, SYSTEM_POWER_STATUS};

use crate::system::{Battery, Reading, SystemValue as Value, Write};

fn status() -> Option<SYSTEM_POWER_STATUS> {
    let mut status = SYSTEM_POWER_STATUS {
        ACLineStatus: 0,
        BatteryFlag: 0,
        BatteryLifePercent: 0,
        SystemStatusFlag: 0,
        BatteryLifeTime: 0,
        BatteryFullLifeTime: 0,
    };
    // SAFETY: kernel32's documented call, filling the struct it is given.
    (unsafe { GetSystemPowerStatus(&mut status) } != 0).then_some(status)
}

pub(super) fn read() -> Reading {
    let status = status();
    let battery = status
        .filter(|s| s.BatteryFlag & 128 == 0 && s.BatteryLifePercent <= 100)
        .map(|s| Battery {
            level: f32::from(s.BatteryLifePercent),
            charging: s.ACLineStatus == 1,
        });
    Reading {
        battery,
        low_power: status.map(|s| s.SystemStatusFlag == 1),
        ..Reading::default()
    }
}

pub(super) fn write(write: Write) -> Result<(), String> {
    Err(why_not(match write {
        Write::Volume(_) | Write::Muted(_) => Value::Volume,
        Write::Brightness(_) => Value::Brightness,
        Write::Wifi(_) => Value::Wifi,
    })
    .to_owned())
}

pub(super) fn why_not(value: Value) -> &'static str {
    match value {
        Value::Battery => "This PC has no system battery",
        Value::Volume => "Volume needs COM's IAudioEndpointVolume, not linked here",
        Value::Brightness => "Brightness needs WMI's WmiMonitorBrightness, not linked here",
        Value::Wifi => "Wi-Fi needs the WLAN API, not linked here",
        Value::LowPower => "GetSystemPowerStatus failed",
    }
}
