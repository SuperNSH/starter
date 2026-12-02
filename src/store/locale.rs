//! The app's UI language: `rust-i18n`'s global locale mirrored into a
//! signal, because a component runs once and only bindings that read a
//! changed signal run again. A binding that shows translated text reads
//! [`app_locale`] and then looks `t!` up, so a language switch redraws it.

use nsh_core::prelude::*;
// nsh_core's prelude has a `t!` of its own; the app translates with rust-i18n.
use rust_i18n::t;

/// The locale code the pages show.
#[derive(Clone, Default, PartialEq)]
struct AppLocale(String);

/// The locale code the pages show (`en`, `zh-CN`), empty until first set
/// (`t!` then answers in the `i18n!` default, `en`). Tracked.
pub fn app_locale() -> String {
    global::<AppLocale>().get().0
}

/// Switches the UI language and saves the choice: `rust-i18n`'s global
/// locale and the signal the string bindings read move together.
pub fn set_app_locale(code: impl Into<String>) {
    let code = code.into();
    apply(&code);
    let mut app_config = super::config::load();
    if app_config.locale != code {
        app_config.locale = code;
        if let Err(error) = super::config::save(&app_config) {
            super::errors::report_error(error);
        }
    }
}

fn apply(code: &str) {
    rust_i18n::set_locale(code);
    global::<AppLocale>().set(AppLocale(code.to_owned()));
}

/// Applies the saved language, once at launch.
pub fn restore() {
    let saved = super::config::peek().locale;
    if CHOICES.iter().any(|(code, _)| *code == saved) {
        apply(&saved);
    }
}

/// The locales the app offers, with their names as read in that language
/// (a language's own name does not translate).
pub const CHOICES: [(&str, &str); 2] = [("en", "English"), ("zh-CN", "中文")];

/// The string under `key`, looked up on every run: a binding given this
/// redraws when the language changes.
pub fn text(key: &'static str) -> impl Fn() -> String {
    move || {
        app_locale();
        t!(key).to_string()
    }
}

/// A screen's title in the app language: the string under
/// `<page_key>.page_title`, or `fallback` when no language has one. Each
/// language's title is made once and kept. Tracked.
pub fn page_title(page_key: &str, fallback: &'static str) -> &'static str {
    use std::collections::HashMap;
    use std::sync::{Mutex, PoisonError};

    static KEPT: Mutex<Option<HashMap<(String, String), &'static str>>> = Mutex::new(None);
    app_locale();
    let key = format!("{page_key}.page_title");
    let code = rust_i18n::locale().to_string();
    let mut kept = KEPT.lock().unwrap_or_else(PoisonError::into_inner);
    *kept
        .get_or_insert_with(HashMap::new)
        .entry((code, key.clone()))
        .or_insert_with(|| {
            let found = t!(key.as_str()).to_string();
            if found.ends_with(&key) {
                fallback
            } else {
                Box::leak(found.into_boxed_str())
            }
        })
}

/// The strings under `keys`, as the `'static` list a control with fixed
/// labels takes (`ui::tabs::tab_bar`). Tracked: called inside `dynamic`,
/// it rebuilds the control in a new language. Each language's list is
/// made once and kept, so switching back and forth allocates nothing new.
pub fn static_labels(keys: &'static [&'static str]) -> &'static [&'static str] {
    use std::collections::HashMap;
    use std::sync::{Mutex, PoisonError};

    type Kept = HashMap<(String, String), &'static [&'static str]>;
    static KEPT: Mutex<Option<Kept>> = Mutex::new(None);
    app_locale();
    let code = rust_i18n::locale().to_string();
    let mut kept = KEPT.lock().unwrap_or_else(PoisonError::into_inner);
    kept.get_or_insert_with(HashMap::new)
        .entry((code, keys.join("\n")))
        .or_insert_with(|| {
            let labels: Vec<&'static str> = keys
                .iter()
                .map(|key| &*Box::leak(t!(*key).into_owned().into_boxed_str()))
                .collect();
            Box::leak(labels.into_boxed_slice())
        })
}
