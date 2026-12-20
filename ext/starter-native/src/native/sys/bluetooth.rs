//! The Bluetooth radio and the paired devices (macOS), through
//! `IOBluetooth`; reading them may prompt the person.

use nsh_platform_macos::objc2::{msg_send, rc::autoreleasepool};
use objc2_io_bluetooth::{BluetoothHCIPowerState, IOBluetoothDevice, IOBluetoothHostController};

use super::usage::BLUETOOTH;
use crate::system::{Bluetooth, Paired};

pub(super) fn read() -> Result<Bluetooth, &'static str> {
    if !BLUETOOTH.granted() {
        return Err(
            "This app's Info.plist has no NSBluetoothAlwaysUsageDescription, without which macOS ends it on reading Bluetooth",
        );
    }
    autoreleasepool(|_| {
        // SAFETY: IOBluetooth's class getters and plain property reads;
        // the objects live in this pool.
        unsafe {
            let controller = IOBluetoothHostController::defaultController()
                .ok_or("This Mac has no Bluetooth controller, or access to it was denied")?;
            let state: i32 = msg_send![&*controller, powerState];
            let mut devices: Vec<Paired> = IOBluetoothDevice::pairedDevices()
                .map(|paired| {
                    (0..paired.count())
                        .filter_map(|at| {
                            let device = paired.objectAtIndex(at).downcast::<IOBluetoothDevice>();
                            let device = device.ok()?;
                            Some(Paired {
                                name: device.name().to_string(),
                                connected: device.isConnected(),
                            })
                        })
                        .collect()
                })
                .unwrap_or_default();
            devices.sort_by(|a, b| (!a.connected, &a.name).cmp(&(!b.connected, &b.name)));
            Ok(Bluetooth {
                powered: powered(state),
                devices,
            })
        }
    })
}

/// Whether the controller's HCI power `state` is on.
fn powered(state: i32) -> bool {
    state as u32 == BluetoothHCIPowerState::ON.0
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn only_the_on_state_is_powered() {
        assert!(powered(BluetoothHCIPowerState::ON.0 as i32));
        assert!(!powered(BluetoothHCIPowerState::OFF.0 as i32));
        assert!(!powered(0xFF));
    }
}
