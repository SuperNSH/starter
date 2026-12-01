//! A real panic on a background thread: the app's panic hook writes a
//! crash report and the app keeps running. Not on the web (no threads,
//! no data folder).

use nsh_core::prelude::*;

use super::log::Log;
use crate::store::crash;
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    text,
};

/// The trigger, and how many reports wait on the device.
pub fn crash(log: Log) -> impl IntoElement {
    crash::refresh();
    let state = crash::crashes();
    view()
        .gap_3()
        .child(text::muted(move || {
            if cfg!(target_arch = "wasm32") {
                "Not on the web: no threads and no data folder.".to_owned()
            } else {
                match state.with(|s| s.reports.len()) {
                    0 => "No crash reports on this device.".to_owned(),
                    n => format!("{n} crash reports on this device (see Diagnostics)."),
                }
            }
        }))
        .child(view().flex_row().child(button_with(
            "Trigger test panic",
            ButtonVariant::Outline,
            ButtonSize::Medium,
            cfg!(target_arch = "wasm32"),
            None,
            move || {
                crash::trigger_test_panic();
                log.record("panic", "Test panic on a background thread", "Crash report");
            },
        )))
}
