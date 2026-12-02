//! The system controls panel: battery, volume, brightness, the radios and
//! do-not-disturb, each row badged with what its source can do, then the
//! two environment values NSH does report (appearance, reduced motion).

use nsh_base::{SliderValue, slider, theme};
use nsh_core::prelude::*;

use super::gated::{bluetooth_row, focus_row};
use super::source::{Capability, Control, SystemOp, battery_line, volume_line};
use super::view::System;
use crate::ui::controls::{progress, switch_row_with};
use crate::ui::layout::{BadgeTone, badge, card, divider};

/// A capability as a badge: simulated values are flagged, not hidden.
pub(super) fn capability_badge(capability: Capability) -> impl IntoElement {
    let tone = match capability {
        Capability::Supported => BadgeTone::Success,
        Capability::Simulated => BadgeTone::Warning,
        Capability::Unavailable(_) => BadgeTone::Neutral,
        Capability::Ask => BadgeTone::Info,
    };
    badge(capability.label(), tone)
}

pub(super) fn note(words: &'static str) -> impl IntoElement {
    text(words)
        .text_xs()
        .text_color(move || theme().muted_foreground)
}

/// A row: the title and its badge over the control, the readout at the
/// end (tests and screen readers read the readout). An unavailable
/// control gives way to its reason.
pub(super) fn row(
    title: &'static str,
    capability: Capability,
    readout_id: &'static str,
    readout: impl Fn() -> String + 'static,
    control: impl IntoElement,
) -> impl IntoElement {
    row_flagged(title, capability, None, readout_id, readout, control)
}

/// [`row`] with a second badge, flagging how the value is reached.
fn row_flagged(
    title: &'static str,
    capability: Capability,
    flag: Option<&'static str>,
    readout_id: &'static str,
    readout: impl Fn() -> String + 'static,
    control: impl IntoElement,
) -> impl IntoElement {
    let unavailable = matches!(capability, Capability::Unavailable(_));
    let readout = move || {
        if unavailable {
            "–".to_owned()
        } else {
            readout()
        }
    };
    let control = match capability {
        Capability::Unavailable(reason) => note(reason).into_element(),
        _ => control.into_element(),
    };
    view()
        .flex_col()
        .gap_2()
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_2()
                .child(
                    text(title)
                        .text_sm()
                        .font_weight(FontWeight::MEDIUM)
                        .text_color(move || theme().foreground),
                )
                .child(capability_badge(capability))
                .children(flag.map(|flag| badge(flag, BadgeTone::Warning)))
                .child(view().flex_1())
                // The id rides a view around the readout, so a test reads
                // it by scope (`id:system-volume >> text:60%`).
                .child(
                    view().test_id(readout_id).child(
                        text(readout)
                            .text_sm()
                            .tabular_nums()
                            .text_color(move || theme().muted_foreground),
                    ),
                ),
        )
        .child(control)
}

/// A level slider named `name` (what screen readers hear and tests drag):
/// the app's slider look, with the name `ui::controls::slider` lacks.
fn level_slider(
    name: &'static str,
    value: impl Fn() -> f32 + 'static,
    on_change: impl Fn(f32) + 'static,
) -> impl IntoElement {
    slider()
        .value(move || Some(SliderValue::Single(f64::from(value()))))
        .on_change(move |next: &SliderValue| on_change(next.start() as f32))
        .min(0.0)
        .max(100.0)
        .step(1.0)
        .accessibility_label(name)
        .rounded_full()
        .focus(|s| {
            s.outline(px(2.0))
                .outline_offset(px(2.0))
                .outline_color(move || theme().ring)
        })
        .track_style(|s| s.h(px(24.0)).justify_center())
        .indicator_style(|s| s.h(px(6.0)).rounded_full().bg(move || theme().muted))
        .range_style(|s| s.rounded_full().bg(move || theme().primary))
        .thumb_style(|s| {
            s.size(px(18.0))
                .rounded_full()
                .bg(move || theme().background)
                .border_2()
                .border_color(move || theme().primary)
                .shadow_sm()
        })
}

pub(super) fn on_off(on: bool) -> String {
    if on { "On" } else { "Off" }.to_owned()
}

/// A switch row for an on/off control.
fn toggle_row(
    sys: System,
    title: &'static str,
    control: Control,
    readout_id: &'static str,
    read: impl Fn(&super::source::SystemState) -> bool + Copy + 'static,
    op: impl Fn(bool) -> SystemOp + 'static,
) -> impl IntoElement {
    row(
        title,
        sys.capability(control),
        readout_id,
        move || on_off(sys.state.with(read)),
        switch_row_with(
            title,
            move || sys.state.with(read),
            move |on| sys.apply(op(on)),
            title,
        ),
    )
}

/// The panel.
pub(crate) fn controls_panel(sys: System) -> impl IntoElement {
    let battery_capability = sys.capability(Control::Battery);
    // Only the stand-in has a charger the app can plug in.
    let charger = if battery_capability == Capability::Simulated {
        switch_row_with(
            "Plugged in",
            move || sys.state.with(|s| s.charging),
            move |on| sys.apply(SystemOp::Charging(on)),
            "Plugged in",
        )
        .into_element()
    } else {
        note("Read from the power adapter; plug it in or out to see it change.").into_element()
    };
    let battery = row(
        "Battery",
        battery_capability,
        "system-battery",
        move || sys.state.with(battery_line),
        view()
            .flex_col()
            .gap_2()
            .child(progress(move || sys.state.with(|s| s.battery)))
            .child(charger),
    );
    let volume = row(
        "Volume",
        sys.capability(Control::Volume),
        "system-volume",
        move || sys.state.with(volume_line),
        view()
            .flex_col()
            .gap_2()
            .child(level_slider(
                "Volume",
                move || sys.state.with(|s| s.volume),
                move |v| sys.apply(SystemOp::Volume(v)),
            ))
            .child(switch_row_with(
                "Mute",
                move || sys.state.with(|s| s.muted),
                move |on| sys.apply(SystemOp::Muted(on)),
                "Mute",
            )),
    );
    // A private API is flagged on the row, with what it means.
    let hint = sys.hint(Control::Brightness);
    let brightness = row_flagged(
        "Brightness",
        sys.capability(Control::Brightness),
        hint.map(|_| "Private API"),
        "system-brightness",
        move || format!("{}%", sys.state.with(|s| s.brightness.round())),
        view()
            .flex_col()
            .gap_2()
            .child(level_slider(
                "Brightness",
                move || sys.state.with(|s| s.brightness),
                move |v| sys.apply(SystemOp::Brightness(v)),
            ))
            .children(hint.map(note)),
    );
    let source_tone = if sys.source_name() == "Simulated" {
        BadgeTone::Warning
    } else {
        BadgeTone::Success
    };
    card()
        .gap_4()
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_2()
                .child(
                    text("Source")
                        .text_sm()
                        .text_color(move || theme().muted_foreground),
                )
                .child(badge(sys.source_name(), source_tone)),
        )
        .child(battery)
        .child(divider())
        .child(volume)
        .child(brightness)
        .child(divider())
        .child(toggle_row(
            sys,
            "Wi-Fi",
            Control::WiFi,
            "system-wifi",
            |s| s.wifi,
            SystemOp::WiFi,
        ))
        .child(bluetooth_row(sys))
        .child(focus_row(sys))
        .child(divider())
        .child(row(
            "Low power mode",
            sys.capability(Control::LowPower),
            "system-low-power",
            move || on_off(sys.state.with(|s| s.low_power)),
            note("Switched in the system's battery settings; apps can only read it."),
        ))
        .child(row(
            "Appearance",
            Capability::Supported,
            "system-appearance",
            || if dark() { "Dark" } else { "Light" }.to_owned(),
            note("Read from the environment; follows the system live."),
        ))
        .child(row(
            "Reduce motion",
            Capability::Supported,
            "system-reduce-motion",
            || on_off(reduce_motion()),
            note("Read from the environment's accessibility settings."),
        ))
}
