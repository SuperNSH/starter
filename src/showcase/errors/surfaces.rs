//! The three surfaces an error can land on without code of its own: the
//! app-wide banner, a toast, and the line under a form field.

use nsh_core::prelude::*;
use rust_i18n::t;

use super::log::Log;
use crate::error::AppError;
use crate::store::{errors, locale};
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    field::field,
    form::{error_line, input_shell},
    text,
};

/// Raises AppErrors into the shell's banner.
pub fn banner(log: Log) -> impl IntoElement {
    let raise = move |code: &'static str, message: &'static str, detail: &'static str| {
        move || {
            errors::report_error(AppError::new(code, message).detail(detail));
            log.record(code, message, "Banner");
        }
    };
    let queued = move || errors::errors().with(|q| q.0.len());
    view()
        .gap_3()
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .gap_2()
                .child(button_with(
                    locale::text("errors.banner.network"),
                    ButtonVariant::Outline,
                    ButtonSize::Medium,
                    false,
                    None,
                    raise(
                        "network",
                        "Could not reach the server",
                        "GET /reports: connection reset",
                    ),
                ))
                .child(button_with(
                    locale::text("errors.banner.storage"),
                    ButtonVariant::Outline,
                    ButtonSize::Medium,
                    false,
                    None,
                    raise(
                        "storage",
                        "The app's storage is full",
                        "needed 2.4 MB, 0.3 MB free",
                    ),
                ))
                .child(button_with(
                    locale::text("errors.banner.internal"),
                    ButtonVariant::Outline,
                    ButtonSize::Medium,
                    false,
                    None,
                    raise(
                        "internal",
                        "Something went wrong on our side",
                        "invariant broken: cart total < 0",
                    ),
                )),
        )
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_3()
                .child(text::muted(move || {
                    locale::app_locale();
                    match queued() {
                        0 => t!("errors.banner.none"),
                        1 => t!("errors.banner.one"),
                        n => t!("errors.banner.many", n = n),
                    }
                    .to_string()
                }))
                .child(button_with(
                    locale::text("errors.banner.clear"),
                    ButtonVariant::Ghost,
                    ButtonSize::Small,
                    move || queued() == 0,
                    Some("Clear all queued errors"),
                    errors::clear_errors,
                )),
        )
}

/// A transient failure as a toast.
pub fn toasts(log: Log) -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .gap_2()
        .child(button_with(
            locale::text("errors.toasts.copy"),
            ButtonVariant::Outline,
            ButtonSize::Medium,
            false,
            None,
            move || {
                crate::ui::toast::notify(t!("errors.toasts.copy_failed").to_string());
                log.record(
                    "clipboard.busy",
                    "Could not copy: the clipboard is busy",
                    "Toast",
                );
            },
        ))
        .child(button_with(
            locale::text("errors.toasts.conflict"),
            ButtonVariant::Outline,
            ButtonSize::Medium,
            false,
            None,
            move || {
                crate::ui::toast::notify(t!("errors.toasts.conflict_failed").to_string());
                log.record(
                    "save.conflict",
                    "Not saved: someone else changed this note",
                    "Toast",
                );
            },
        ))
}

/// What the email field says is wrong, if anything.
pub fn email_problem(email: &str) -> Option<String> {
    let email = email.trim();
    if email.is_empty() {
        Some(t!("errors.fields.email_empty").to_string())
    } else if !email.contains('@') || !email.rsplit('@').next().is_some_and(|d| d.contains('.')) {
        Some(t!("errors.fields.email_invalid").to_string())
    } else {
        None
    }
}

/// What the age field says is wrong, if anything.
pub fn age_problem(age: &str) -> Option<String> {
    match age.trim().parse::<u32>() {
        Ok(1..=120) => None,
        Ok(_) => Some(t!("errors.fields.age_range").to_string()),
        Err(_) => Some(t!("errors.fields.age_whole").to_string()),
    }
}

/// Field validation: quiet until the first Validate, then live.
pub fn inline(log: Log) -> impl IntoElement {
    let email = signal(String::new());
    let age = signal(String::new());
    let submitted = signal(false);
    let saved = signal(false);
    let email_error = move || {
        locale::app_locale();
        submitted
            .get()
            .then(|| email.with(|e| email_problem(e)))
            .flatten()
    };
    let age_error = move || {
        locale::app_locale();
        submitted
            .get()
            .then(|| age.with(|a| age_problem(a)))
            .flatten()
    };
    let validate = move || {
        submitted.set(true);
        let problems = [
            email.with_untracked(|e| email_problem(e)),
            age.with_untracked(|a| age_problem(a)),
        ];
        let failed = problems.iter().flatten().count();
        saved.set(failed == 0);
        if failed > 0 {
            log.record(
                "invalid",
                format!("{failed} field(s) need attention"),
                "Inline",
            );
        }
    };
    view()
        .gap_3()
        .child(field(
            locale::text("errors.fields.email"),
            view()
                .gap_1()
                .child(
                    input_shell(move || email_error().is_some())
                        .test_id("errors-email")
                        .value(move || email.get())
                        .on_change(move |t: &str| email.set(t.to_owned()))
                        .placeholder("name@example.com"),
                )
                .child(error_line(email_error)),
        ))
        .child(field(
            locale::text("errors.fields.age"),
            view()
                .gap_1()
                .child(
                    input_shell(move || age_error().is_some())
                        .test_id("errors-age")
                        .value(move || age.get())
                        .on_change(move |t: &str| age.set(t.to_owned()))
                        .keyboard_type(KeyboardType::Number)
                        .placeholder("34"),
                )
                .child(error_line(age_error)),
        ))
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_3()
                .child(button_with(
                    locale::text("errors.fields.validate"),
                    ButtonVariant::Primary,
                    ButtonSize::Medium,
                    false,
                    None,
                    validate,
                ))
                .child(when(
                    move || saved.get(),
                    || text::muted(locale::text("errors.fields.ok")),
                )),
        )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn emails_need_an_at_and_a_dotted_domain() {
        assert!(email_problem("").is_some());
        assert!(email_problem("ada").is_some());
        assert!(email_problem("ada@local").is_some());
        assert_eq!(email_problem(" ada@example.com "), None);
    }

    #[test]
    fn ages_are_whole_years_in_range() {
        assert!(age_problem("0").is_some());
        assert!(age_problem("12.5").is_some());
        assert!(age_problem("121").is_some());
        assert_eq!(age_problem("34"), None);
    }
}
