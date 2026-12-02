//! iOS: `UIDevice`'s battery (with monitoring switched on), `UIScreen`'s
//! brightness, `AVAudioSession`'s output volume (read only: iOS lets the
//! user's buttons set it, not apps) and the low power mode.

use objc2::{
    msg_send,
    rc::{Retained, autoreleasepool},
    runtime::{AnyClass, AnyObject, Bool, Sel},
    sel,
};

use super::{Battery, Reading, Value, Volume, Write};

#[link(name = "AVFAudio", kind = "framework")]
unsafe extern "C" {}

fn shared(class: &std::ffi::CStr, getter: Sel) -> Option<Retained<AnyObject>> {
    let class = AnyClass::get(class)?;
    // SAFETY: a class's documented singleton getter, taking no arguments.
    unsafe { msg_send![class, performSelector: getter] }
}

pub(super) fn read() -> Reading {
    autoreleasepool(|_| {
        let device = shared(c"UIDevice", sel!(currentDevice));
        let battery = device.and_then(|device| {
            // SAFETY: UIDevice's battery API; monitoring must be on for
            // the level to be known.
            let (level, state): (f32, isize) = unsafe {
                let _: () = msg_send![&*device, setBatteryMonitoringEnabled: true];
                (
                    msg_send![&*device, batteryLevel],
                    msg_send![&*device, batteryState],
                )
            };
            // A level of -1 (the simulator) is unknown.
            (level >= 0.0).then(|| Battery {
                level: (level * 100.0).clamp(0.0, 100.0),
                // UIDeviceBatteryStateCharging (2) or Full (3).
                charging: state >= 2,
            })
        });
        let brightness = shared(c"UIScreen", sel!(mainScreen)).map(|screen| {
            // SAFETY: UIScreen's `brightness`, 0 to 1.
            let level: f64 = unsafe { msg_send![&*screen, brightness] };
            (level as f32 * 100.0).clamp(0.0, 100.0)
        });
        let volume = shared(c"AVAudioSession", sel!(sharedInstance)).map(|session| {
            // SAFETY: AVAudioSession's `outputVolume`, 0 to 1.
            let level: f32 = unsafe { msg_send![&*session, outputVolume] };
            Volume {
                level: (level * 100.0).clamp(0.0, 100.0),
                muted: false,
            }
        });
        let low_power = shared(c"NSProcessInfo", sel!(processInfo)).map(|info| {
            // SAFETY: NSProcessInfo's `isLowPowerModeEnabled` (iOS 9).
            let on: Bool = unsafe { msg_send![&*info, isLowPowerModeEnabled] };
            on.as_bool()
        });
        Reading {
            battery,
            volume,
            brightness,
            wifi: None,
            low_power,
        }
    })
}

pub(super) fn write(write: Write) -> Result<(), String> {
    match write {
        Write::Brightness(percent) if percent.is_finite() => {
            let screen = shared(c"UIScreen", sel!(mainScreen)).ok_or("No main screen")?;
            let level = f64::from(percent.clamp(0.0, 100.0) / 100.0);
            // SAFETY: UIScreen's `setBrightness:`, 0 to 1.
            let _: () = unsafe { msg_send![&*screen, setBrightness: level] };
            Ok(())
        }
        Write::Brightness(percent) => Err(format!("{percent} is not a level")),
        Write::Volume(_) | Write::Muted(_) => {
            Err("iOS lets apps read the output volume, not set it".to_owned())
        }
        Write::WiFi(_) => Err(why_not(Value::WiFi).to_owned()),
    }
}

pub(super) fn why_not(value: Value) -> &'static str {
    match value {
        Value::Battery => "The battery level is unknown here (the simulator reports none)",
        Value::Volume => "No audio session",
        Value::Brightness => "No main screen",
        Value::WiFi => "iOS has no public API for the Wi-Fi radio",
        Value::LowPower => "No process info",
    }
}
