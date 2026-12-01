//! macOS: the Bluetooth radio's power and the paired devices, through
//! IOBluetooth. The first call raises the system's Bluetooth privacy
//! prompt, so it runs only after the user asks for it.

use nsh_platform_macos::objc2::{msg_send, rc::autoreleasepool};
use objc2_io_bluetooth::{BluetoothHCIPowerState, IOBluetoothDevice, IOBluetoothHostController};

use super::{Bluetooth, Paired};

pub(super) fn read() -> Result<Bluetooth, &'static str> {
    autoreleasepool(|_| {
        // SAFETY: IOBluetooth's class getters and plain property reads;
        // none of them throw.
        unsafe {
            let controller = IOBluetoothHostController::defaultController()
                .ok_or("This Mac has no Bluetooth controller, or access to it was denied")?;
            // The crate declares `powerState` unsigned where the runtime
            // says signed; a direct i32 send passes objc2's type check.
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

/// Only `kBluetoothHCIPowerStateON` is on; off and uninitialized (0xFF)
/// read as off.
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
