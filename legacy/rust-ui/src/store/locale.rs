use nsh_core::prelude::*;
use rust_i18n::t;

#[derive(Clone, Default, PartialEq)]
struct AppLocale(String);

pub fn app_locale() -> String {
    global::<AppLocale>().get().0
}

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

pub fn restore() {
    let saved = super::config::peek().locale;
    if CHOICES.iter().any(|(code, _)| *code == saved) {
        apply(&saved);
    }
}

pub const CHOICES: [(&str, &str); 2] = [("en", "English"), ("zh-CN", "中文")];

pub fn text(key: &'static str) -> impl Fn() -> String {
    move || {
        app_locale();
        t!(key).to_string()
    }
}

pub fn page_title(page_key: &str, fallback: &'static str) -> &'static str {
    use std::collections::HashMap;
    use std::sync::{Mutex, PoisonError};

    static KEPT: Mutex<Option<HashMap<(String, String), &'static str>>> = Mutex::new(None);
    app_locale();
    let key = format!("{page_key}.page_title");
    let code = rust_i18n::locale().to_string();
    let mut kept = KEPT.lock().unwrap_or_else(PoisonError::into_inner);
    kept.get_or_insert_with(HashMap::new)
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
