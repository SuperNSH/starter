//! A real panic on a background thread: the app's panic hook writes a
//! crash report and the app keeps running. Not on the web (no threads,
//! no data folder).

use nsh_core::prelude::*;
use rust_i18n::t;

use super::log::Log;
use crate::store::{crash, locale};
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
            locale::app_locale();
            if cfg!(target_arch = "wasm32") {
                t!("errors.crash.web").to_string()
            } else {
                match state.with(|s| s.reports.len()) {
                    0 => t!("errors.crash.none").to_string(),
                    n => t!("errors.crash.count", n = n).to_string(),
                }
            }
        }))
        .child(view().flex_row().child(button_with(
            locale::text("errors.crash.trigger"),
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
