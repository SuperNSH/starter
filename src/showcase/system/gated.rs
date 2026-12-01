//! The two rows a system prompt gates: Bluetooth (IOBluetooth asks on the
//! first read) and do not disturb (the Focus status asks for access). Each
//! offers a button and reads nothing before it is pressed; the Bluetooth
//! choice is saved in `Storage` so the next visit reads at once.

use nsh_base::theme;
use nsh_core::prelude::*;
use nsh_core::storage::Storage;

use super::controls::{note, on_off, row};
use super::source::{Capability, Control, Device, SystemOp, SystemSource};
use super::view::System;
use crate::ui::button::{ButtonSize, ButtonVariant, button_with};
use crate::ui::controls::switch_row_with;

const BLUETOOTH_KEY: &str = "system.bluetooth";

/// Whether the user chose to show Bluetooth on an earlier visit.
pub(super) fn bluetooth_remembered() -> bool {
    Storage::get_item(BLUETOOTH_KEY).is_some_and(|v| v == "shown")
}

/// Saves the choice; a store that refuses keeps it for this visit only.
pub(super) fn remember_bluetooth() {
    let _ = Storage::set_item(BLUETOOTH_KEY, "shown".to_owned());
}

/// The gated rows' capabilities and the paired devices.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct Gated {
    pub bluetooth: Capability,
    pub dnd: Capability,
    pub paired: Vec<Device>,
}

impl Gated {
    pub(super) fn of(source: &dyn SystemSource) -> Gated {
        Gated {
            bluetooth: source.capability(Control::Bluetooth),
            dnd: source.capability(Control::DoNotDisturb),
            paired: source.paired(),
        }
    }
}

/// A gated row's words and control.
#[derive(Clone, Copy)]
struct Spec {
    title: &'static str,
    id: &'static str,
    control: Control,
    /// The go-ahead button's label, and what pressing it does.
    ask: &'static str,
    why_ask: &'static str,
    /// What the row says once it reads the system.
    read_only: &'static str,
}

const BLUETOOTH: Spec = Spec {
    title: "Bluetooth",
    id: "system-bluetooth",
    control: Control::Bluetooth,
    ask: "Show Bluetooth",
    why_ask: "The system asks for Bluetooth access on the first read; nothing is read before you press.",
    read_only: "Switched in Control Center; apps can only read the radio.",
};

const FOCUS: Spec = Spec {
    title: "Do not disturb",
    id: "system-dnd",
    control: Control::DoNotDisturb,
    ask: "Allow Focus status",
    why_ask: "The system asks once; the row then follows your Focus, read every second.",
    read_only: "Read from the Focus status; turned on in Control Center, not by apps.",
};

impl Spec {
    fn on(self, sys: System) -> bool {
        sys.state.with(|s| match self.control {
            Control::Bluetooth => s.bluetooth,
            _ => s.dnd,
        })
    }

    fn op(self, on: bool) -> SystemOp {
        match self.control {
            Control::Bluetooth => SystemOp::Bluetooth(on),
            _ => SystemOp::DoNotDisturb(on),
        }
    }

    /// The row, by capability: the go-ahead button, a stand-in switch, or
    /// the read-only note.
    fn row(self, sys: System, capability: Capability) -> impl IntoElement {
        let body = match capability {
            Capability::Ask => view()
                .flex_col()
                .items_start()
                .gap_2()
                .child(button_with(
                    self.ask,
                    ButtonVariant::Outline,
                    ButtonSize::Small,
                    false,
                    Some(self.ask),
                    move || sys.allow(self.control),
                ))
                .child(note(self.why_ask))
                .into_element(),
            Capability::Simulated => switch_row_with(
                self.title,
                move || self.on(sys),
                move |on| sys.apply(self.op(on)),
                self.title,
            )
            .into_element(),
            _ => note(self.read_only).into_element(),
        };
        row(
            self.title,
            capability,
            self.id,
            move || {
                if capability == Capability::Ask {
                    "Not read".to_owned()
                } else {
                    on_off(self.on(sys))
                }
            },
            body,
        )
    }
}

fn device_line(device: &Device) -> impl IntoElement + use<> {
    let state = if device.connected {
        "Connected"
    } else {
        "Not connected"
    };
    view()
        .flex_row()
        .items_center()
        .gap_2()
        .child(
            text(device.name.clone())
                .text_sm()
                .text_color(move || theme().foreground),
        )
        .child(view().flex_1())
        .child(note(state))
}

fn paired_list(devices: &[Device]) -> AnyElement {
    if devices.is_empty() {
        return view().into_element();
    }
    view()
        .test_id("system-bluetooth-devices")
        .flex_col()
        .gap_1()
        .pl_3()
        .children(devices.iter().map(device_line))
        .into_element()
}

/// The Bluetooth row and the paired devices under it, rebuilt when its
/// capability or the devices change.
pub(super) fn bluetooth_row(sys: System) -> impl IntoElement {
    dynamic(move || {
        let gated = sys.gated.get();
        view()
            .flex_col()
            .gap_2()
            .child(BLUETOOTH.row(sys, gated.bluetooth))
            .child(paired_list(&gated.paired))
    })
}

/// The do not disturb row: the Focus status, once access is allowed.
pub(super) fn focus_row(sys: System) -> impl IntoElement {
    dynamic(move || FOCUS.row(sys, sys.gated.with(|g| g.dnd)))
}
