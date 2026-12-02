//! The system controls panel: battery, volume, brightness, the radios and
//! do-not-disturb, each row badged with what its source can do, then the
//! two environment values NSH does report (appearance, reduced motion).

use nsh_base::{SliderValue, slider, theme};
use nsh_core::prelude::*;

use super::gated::{bluetooth_row, focus_row};
use super::source::{Capability, Control, SystemOp, battery_line, volume_line};
use super::view::System;
use crate::store::locale;
use crate::ui::controls::{progress, switch_row_with};
use crate::ui::layout::{BadgeTone, badge, card, divider};

/// Words the page shows: the string under a `system.` key, in the language
/// now; anything else (a reason the machine gave) as it came.
pub(super) fn words(text: &'static str) -> String {
    if text.starts_with("system.") {
        locale::text(text)()
    } else {
        text.to_owned()
    }
}

/// A capability as a badge: simulated values are flagged, not hidden.
pub(super) fn capability_badge(capability: Capability) -> impl IntoElement {
    let tone = match capability {
        Capability::Supported => BadgeTone::Success,
        Capability::Simulated => BadgeTone::Warning,
        Capability::Unavailable(_) => BadgeTone::Neutral,
        Capability::Ask => BadgeTone::Info,
    };
    badge(move || words(capability.label()), tone)
}

pub(super) fn note(line: &'static str) -> impl IntoElement {
    text(move || words(line))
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
        // Tracked: the source's words (Muted, Charging) follow the language.
        locale::app_locale();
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
                    text(move || words(title))
                        .text_sm()
                        .font_weight(FontWeight::MEDIUM)
                        .text_color(move || theme().foreground),
                )
                .child(capability_badge(capability))
                .children(flag.map(|flag| badge(move || words(flag), BadgeTone::Warning)))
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

/// A source's name as shown: the stand-in's translated, a platform's (a
/// product name) as it is.
pub(super) fn source_words(name: &'static str) -> String {
    if name == "Simulated" {
        locale::text("system.capability.simulated")()
    } else {
        name.to_owned()
    }
}

pub(super) fn on_off(on: bool) -> String {
    locale::text(if on { "system.on" } else { "system.off" })()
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
            locale::text("system.controls.plugged_in"),
            move || sys.state.with(|s| s.charging),
            move |on| sys.apply(SystemOp::Charging(on)),
            "Plugged in",
        )
        .into_element()
    } else {
        note("system.controls.adapter_note").into_element()
    };
    let battery = row(
        "system.controls.battery",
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
        "system.controls.volume",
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
                locale::text("system.controls.mute"),
                move || sys.state.with(|s| s.muted),
                move |on| sys.apply(SystemOp::Muted(on)),
                "Mute",
            )),
    );
    // A private API is flagged on the row, with what it means.
    let hint = sys.hint(Control::Brightness);
    let brightness = row_flagged(
        "system.controls.brightness",
        sys.capability(Control::Brightness),
        hint.map(|_| "system.controls.private_api"),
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
                    text(locale::text("system.controls.source"))
                        .text_sm()
                        .text_color(move || theme().muted_foreground),
                )
                .child(badge(move || source_words(sys.source_name()), source_tone)),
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
            "system.controls.low_power",
            sys.capability(Control::LowPower),
            "system-low-power",
            move || on_off(sys.state.with(|s| s.low_power)),
            note("system.controls.low_power_note"),
        ))
        .child(row(
            "system.controls.appearance",
            Capability::Supported,
            "system-appearance",
            || {
                locale::text(if dark() {
                    "system.controls.dark"
                } else {
                    "system.controls.light"
                })()
            },
            note("system.controls.appearance_note"),
        ))
        .child(row(
            "system.controls.reduce_motion",
            Capability::Supported,
            "system-reduce-motion",
            || on_off(reduce_motion()),
            note("system.controls.reduce_motion_note"),
        ))
}
