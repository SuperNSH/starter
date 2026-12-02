//! A filesystem error: reading a settings file that is not there becomes
//! an `AppError` whose cause is the OS error, shown as its chain.

use std::path::{Path, PathBuf};

use nsh_core::prelude::*;

use super::log::Log;
use super::structured::link;
use crate::error::AppError;
use crate::store::locale;
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    text,
};

/// A file no one writes: the read always fails.
pub fn missing_path() -> PathBuf {
    std::env::temp_dir()
        .join("nsh-starter-error-playground")
        .join("missing-settings.json")
}

/// Reads the settings at `path`; a failure keeps the OS error as its cause.
pub fn load_settings(path: &Path) -> Result<String, AppError> {
    std::fs::read_to_string(path).map_err(|e| {
        AppError::new("settings.load", "Could not load the saved settings")
            .detail(format!("while reading {}", path.display()))
            .caused_by(AppError::new("io", e.kind().to_string()).detail(e.to_string()))
    })
}

/// The trigger, and the chain of the last failure.
pub fn fs_error(log: Log) -> impl IntoElement {
    let failure = signal(None::<AppError>);
    view()
        .gap_3()
        .child(view().flex_row().child(button_with(
            locale::text("errors.fs.read"),
            ButtonVariant::Outline,
            ButtonSize::Medium,
            false,
            None,
            move || match load_settings(&missing_path()) {
                Ok(_) => failure.set(None),
                Err(error) => {
                    log.record(error.code.clone(), error.message.clone(), "Inline");
                    failure.set(Some(error));
                }
            },
        )))
        .child(dynamic(move || match failure.get() {
            Some(error) => view()
                .test_id("errors-fs-chain")
                .gap_2()
                .children(
                    error
                        .chain()
                        .cloned()
                        .enumerate()
                        .map(|(depth, e)| link(depth, e)),
                )
                .into_element(),
            None => text::muted(locale::text("errors.fs.empty")).into_element(),
        }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_missing_file_is_an_app_error_caused_by_the_os() {
        let error = load_settings(&missing_path()).expect_err("nothing is there");
        let chain: Vec<&str> = error.chain().map(|e| e.code.as_ref()).collect();
        assert_eq!(chain, ["settings.load", "io"]);
        let cause = error.chain().nth(1).expect("a cause");
        assert_eq!(cause.message.as_ref(), "entity not found");
    }
}
