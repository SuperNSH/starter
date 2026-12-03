use nsh_base::theme;
use nsh_core::prelude::*;
use nsh_core::storage::Storage;

use super::controls::{note, on_off, row};
use super::source::{Capability, Control, Device, SystemOp, SystemSource};
use super::view::System;
use crate::store::locale;
use crate::ui::button::{ButtonSize, ButtonVariant, button_with};
use crate::ui::controls::switch_row_with;

const BLUETOOTH_KEY: &str = "system.bluetooth";

pub(super) fn bluetooth_remembered() -> bool {
    Storage::get_item(BLUETOOTH_KEY).is_some_and(|v| v == "shown")
}

pub(super) fn remember_bluetooth() {
    let _ = Storage::set_item(BLUETOOTH_KEY, "shown".to_owned());
}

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

#[derive(Clone, Copy)]
struct Spec {
    title: &'static str,
    name: &'static str,
    id: &'static str,
    control: Control,
    ask: &'static str,
    ask_name: &'static str,
    why_ask: &'static str,
    read_only: &'static str,
}

const BLUETOOTH: Spec = Spec {
    title: "system.bluetooth.title",
    name: "Bluetooth",
    id: "system-bluetooth",
    control: Control::Bluetooth,
    ask: "system.bluetooth.ask",
    ask_name: "Show Bluetooth",
    why_ask: "system.bluetooth.why_ask",
    read_only: "system.bluetooth.read_only",
};

const FOCUS: Spec = Spec {
    title: "system.dnd.title",
    name: "Do not disturb",
    id: "system-dnd",
    control: Control::DoNotDisturb,
    ask: "system.dnd.ask",
    ask_name: "Allow Focus status",
    why_ask: "system.dnd.why_ask",
    read_only: "system.dnd.read_only",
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

    fn row(self, sys: System, capability: Capability) -> impl IntoElement {
        let body = match capability {
            Capability::Ask => view()
                .flex_col()
                .items_start()
                .gap_2()
                .child(button_with(
                    locale::text(self.ask),
                    ButtonVariant::Outline,
                    ButtonSize::Small,
                    false,
                    Some(self.ask_name),
                    move || sys.allow(self.control),
                ))
                .child(note(self.why_ask))
                .into_element(),
            Capability::Simulated => switch_row_with(
                locale::text(self.title),
                move || self.on(sys),
                move |on| sys.apply(self.op(on)),
                self.name,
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
                    locale::text("system.not_read")()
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
        "system.bluetooth.connected"
    } else {
        "system.bluetooth.not_connected"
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

pub(super) fn focus_row(sys: System) -> impl IntoElement {
    dynamic(move || FOCUS.row(sys, sys.gated.with(|g| g.dnd)))
}
