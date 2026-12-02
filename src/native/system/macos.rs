//! macOS: IOKit's power sources, CoreAudio's default output device,
//! CoreWLAN's interface, `NSProcessInfo`'s low power mode and the private
//! DisplayServices' brightness ([`super::display`]).

use std::ffi::c_void;

use nsh_platform_macos::objc2::{
    msg_send,
    rc::{Retained, autoreleasepool},
    runtime::{AnyClass, AnyObject, Bool},
};
use objc2_core_foundation::{CFArray, CFBoolean, CFNumber, CFString, CFType};
use objc2_io_kit::{
    IOPSCopyPowerSourcesInfo, IOPSCopyPowerSourcesList, IOPSGetPowerSourceDescription,
};

use super::{Battery, Reading, Value, Volume, Write, display};

pub(super) fn read() -> Reading {
    autoreleasepool(|_| Reading {
        battery: battery(),
        volume: volume(),
        brightness: display::brightness().ok(),
        wifi: wifi_interface().map(|wifi| {
            // SAFETY: CWInterface's `powerOn`.
            let on: Bool = unsafe { msg_send![&*wifi, powerOn] };
            on.as_bool()
        }),
        low_power: low_power(),
    })
}

pub(super) fn write(write: Write) -> Result<(), String> {
    match write {
        Write::Volume(level) => set_volume(level / 100.0),
        Write::Muted(muted) => {
            let device = output_device().ok_or("There is no default output device")?;
            set(device, address(MUTE, OUTPUT, MAIN), u32::from(muted))
                .ok_or_else(|| "The output device has no mute to set".to_owned())
        }
        Write::Brightness(level) => display::set_brightness(level),
        Write::WiFi(on) => autoreleasepool(|_| {
            let wifi = wifi_interface().ok_or("This Mac has no Wi-Fi interface")?;
            let mut error: *mut AnyObject = std::ptr::null_mut();
            // SAFETY: CWInterface's `setPower:error:`, with an out pointer
            // for the NSError it may give back (autoreleased).
            let done: Bool = unsafe { msg_send![&*wifi, setPower: on, error: &mut error] };
            if done.as_bool() {
                Ok(())
            } else {
                Err("macOS refused to switch the Wi-Fi radio".to_owned())
            }
        }),
    }
}

pub(super) fn why_not(value: Value) -> &'static str {
    match value {
        Value::Battery => "This Mac has no internal battery",
        Value::Volume => "The default output device has no software volume",
        Value::Brightness => display::brightness().err().unwrap_or(display::REFUSED),
        Value::WiFi => "This Mac has no Wi-Fi interface",
        Value::LowPower => "Low power mode needs macOS 12",
    }
}

// ---- IOKit power sources ----

fn battery() -> Option<Battery> {
    let blob = IOPSCopyPowerSourcesInfo()?;
    // SAFETY: `blob` is the snapshot IOPSCopyPowerSourcesInfo gave.
    let list: Retained<CFArray> = unsafe { IOPSCopyPowerSourcesList(Some(&blob)) }?.into();
    // SAFETY: the list holds power source handles, CF objects.
    let list = unsafe { list.cast_unchecked::<CFType>() };
    (0..list.len()).find_map(|at| {
        let source = list.get(at)?;
        // SAFETY: `source` came from this snapshot's list.
        let info = unsafe { IOPSGetPowerSourceDescription(Some(&blob), Some(&source)) }?;
        // SAFETY: IOPSKeys.h: the description's keys are CFStrings.
        let info = unsafe { info.cast_unchecked::<CFString, CFType>() };
        let text = |key: &'static str| {
            info.get(&CFString::from_static_str(key))?
                .downcast::<CFString>()
                .ok()
                .map(|s| s.to_string())
        };
        let number = |key: &'static str| {
            info.get(&CFString::from_static_str(key))?
                .downcast::<CFNumber>()
                .ok()?
                .as_i32()
        };
        if text("Type")? != "InternalBattery" {
            return None;
        }
        let now = number("Current Capacity")?;
        let max = number("Max Capacity").filter(|m| *m > 0).unwrap_or(100);
        let charging = info
            .get(&CFString::from_static_str("Is Charging"))
            .and_then(|v| v.downcast::<CFBoolean>().ok())
            .is_some_and(|b| b.as_bool());
        Some(Battery {
            level: (now as f32 * 100.0 / max as f32).clamp(0.0, 100.0),
            charging,
        })
    })
}

// ---- CoreAudio ----

#[repr(C)]
#[derive(Clone, Copy)]
struct Address {
    selector: u32,
    scope: u32,
    element: u32,
}

const fn address(selector: u32, scope: u32, element: u32) -> Address {
    Address {
        selector,
        scope,
        element,
    }
}

const fn four(code: &[u8; 4]) -> u32 {
    u32::from_be_bytes(*code)
}

const SYSTEM_OBJECT: u32 = 1;
const MAIN: u32 = 0;
const GLOBAL: u32 = four(b"glob");
const OUTPUT: u32 = four(b"outp");
const DEFAULT_OUTPUT: u32 = four(b"dOut");
/// `kAudioHardwareServiceDeviceProperty_VirtualMainVolume`: the one
/// volume the menu bar slider moves, over every channel.
const VIRTUAL_MAIN: u32 = four(b"vmvc");
const SCALAR: u32 = four(b"volm");
const MUTE: u32 = four(b"mute");

#[link(name = "CoreAudio", kind = "framework")]
unsafe extern "C" {
    fn AudioObjectHasProperty(object: u32, address: *const Address) -> u8;
    fn AudioObjectIsPropertySettable(object: u32, address: *const Address, out: *mut u8) -> i32;
    fn AudioObjectGetPropertyData(
        object: u32,
        address: *const Address,
        qualifier_size: u32,
        qualifier: *const c_void,
        size: *mut u32,
        data: *mut c_void,
    ) -> i32;
    fn AudioObjectSetPropertyData(
        object: u32,
        address: *const Address,
        qualifier_size: u32,
        qualifier: *const c_void,
        size: u32,
        data: *const c_void,
    ) -> i32;
}

/// A plain value property (a u32 or an f32).
fn get<T: Copy + Default>(object: u32, address: Address) -> Option<T> {
    let mut value = T::default();
    let mut size = std::mem::size_of::<T>() as u32;
    // SAFETY: CoreAudio's documented calls, writing at most `size` bytes
    // into a `T` on the stack.
    let status = unsafe {
        if AudioObjectHasProperty(object, &address) == 0 {
            return None;
        }
        AudioObjectGetPropertyData(
            object,
            &address,
            0,
            std::ptr::null(),
            &mut size,
            (&raw mut value).cast(),
        )
    };
    (status == 0).then_some(value)
}

fn set<T: Copy>(object: u32, address: Address, value: T) -> Option<()> {
    let mut settable = 0_u8;
    // SAFETY: CoreAudio's documented calls, reading `size_of::<T>()`
    // bytes from `value`.
    let status = unsafe {
        if AudioObjectHasProperty(object, &address) == 0
            || AudioObjectIsPropertySettable(object, &address, &mut settable) != 0
            || settable == 0
        {
            return None;
        }
        AudioObjectSetPropertyData(
            object,
            &address,
            0,
            std::ptr::null(),
            std::mem::size_of::<T>() as u32,
            (&raw const value).cast(),
        )
    };
    (status == 0).then_some(())
}

fn output_device() -> Option<u32> {
    get::<u32>(SYSTEM_OBJECT, address(DEFAULT_OUTPUT, GLOBAL, MAIN)).filter(|d| *d != 0)
}

/// Where the device keeps its volume: the virtual main, the main scalar,
/// or the first channel's.
const VOLUMES: [Address; 3] = [
    address(VIRTUAL_MAIN, OUTPUT, MAIN),
    address(SCALAR, OUTPUT, MAIN),
    address(SCALAR, OUTPUT, 1),
];

fn volume() -> Option<Volume> {
    let device = output_device()?;
    let level = VOLUMES.iter().find_map(|a| get::<f32>(device, *a))?;
    let muted = get::<u32>(device, address(MUTE, OUTPUT, MAIN)).is_some_and(|m| m != 0);
    Some(Volume {
        level: (level * 100.0).clamp(0.0, 100.0),
        muted,
    })
}

fn set_volume(level: f32) -> Result<(), String> {
    if !level.is_finite() {
        return Err(format!("{level} is not a level"));
    }
    let level = level.clamp(0.0, 1.0);
    let device = output_device().ok_or("There is no default output device")?;
    if VOLUMES[..2]
        .iter()
        .any(|a| set(device, *a, level).is_some())
    {
        return Ok(());
    }
    // A device with no main volume: each stereo channel.
    set(device, address(SCALAR, OUTPUT, 1), level)
        .and(set(device, address(SCALAR, OUTPUT, 2), level))
        .ok_or_else(|| "The output device's volume cannot be set".to_owned())
}

// ---- CoreWLAN and NSProcessInfo ----

#[link(name = "CoreWLAN", kind = "framework")]
unsafe extern "C" {}

fn wifi_interface() -> Option<Retained<AnyObject>> {
    let client = AnyClass::get(c"CWWiFiClient")?;
    // SAFETY: CWWiFiClient's `sharedWiFiClient` and `interface`; reading
    // the power state needs no Location permission (the network's name
    // would).
    unsafe {
        let shared: Option<Retained<AnyObject>> = msg_send![client, sharedWiFiClient];
        msg_send![&*shared?, interface]
    }
}

fn low_power() -> Option<bool> {
    let info = AnyClass::get(c"NSProcessInfo")?;
    // SAFETY: NSProcessInfo's `processInfo`; `isLowPowerModeEnabled` is
    // asked only where it answers (macOS 12).
    unsafe {
        let info: Retained<AnyObject> = msg_send![info, processInfo];
        if !info
            .class()
            .responds_to(nsh_platform_macos::objc2::sel!(isLowPowerModeEnabled))
        {
            return None;
        }
        let on: Bool = msg_send![&*info, isLowPowerModeEnabled];
        Some(on.as_bool())
    }
}
