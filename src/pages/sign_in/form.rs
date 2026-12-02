//! The email form: sign in to an account, or create one (a confirm field
//! and the password-length rule join in that mode).

use nsh_base::theme;
use nsh_core::element::{AutoCapitalize, AutoFill, KeyboardType, ReturnKeyType};
use nsh_core::prelude::*;
use nsh_form::{BindField, Field, Form, SubmitError, field};

use crate::error::AppError;
use crate::services::validation;
use crate::store::{locale, session};
use crate::ui::button::{ButtonSize, ButtonVariant, button_with};
use crate::ui::form::{SubmitRule, error_line, input_shell, message_banner, submit_first_form};
use crate::ui::{layout, text};

/// What the form holds.
#[derive(Clone, Default, PartialEq)]
pub struct Credentials {
    email: String,
    password: String,
    confirm: String,
}

/// Whether the form signs in or makes an account.
#[derive(Clone, Copy, PartialEq, Eq)]
enum Mode {
    SignIn,
    SignUp,
}

/// The form, its mode and fields: made by the page, so a sign-in that
/// swaps the form's card out leaves them (and the rules reading them) live.
#[derive(Clone, Copy)]
pub struct EmailForm {
    form: Form<Credentials>,
    mode: Signal<Mode>,
    email: Field<Credentials, String>,
    password: Field<Credentials, String>,
    confirm: Field<Credentials, String>,
}

/// Makes the form under the current (the page's) owner.
pub fn make_form() -> EmailForm {
    let form = submit_first_form(Credentials::default());
    let mode = signal(Mode::SignIn);
    let email = field!(form, email).check(|email: &String, _: &Credentials| {
        validation::email_error(email).map(|_| locale::text("sign_in.email_invalid")())
    });
    let password = field!(form, password).check(move |password: &String, _: &Credentials| {
        if password.is_empty() {
            Some(locale::text("sign_in.password_required")())
        } else if mode.get_untracked() == Mode::SignUp {
            validation::password_error(password).map(|_| locale::text("sign_in.password_short")())
        } else {
            None
        }
    });
    let confirm = field!(form, confirm).check(move |confirm: &String, values: &Credentials| {
        (mode.get_untracked() == Mode::SignUp)
            .then(|| validation::password_confirm_error(&values.password, confirm))
            .flatten()
            .map(|_| locale::text("sign_in.confirm_mismatch")())
    });
    EmailForm {
        form,
        mode,
        email,
        password,
        confirm,
    }
}

/// Empties the form after a sign-out, back in sign-in mode.
pub fn clear(state: EmailForm) {
    state.mode.set(Mode::SignIn);
    state.form.reset_with(Credentials::default());
}

/// The form's card. `page` owns the submit: a sign-in swaps this card out
/// while the submit runs, and a task of the card's would end unfinished.
pub fn email_form(state: EmailForm, page: Owner) -> impl IntoElement {
    let EmailForm {
        form,
        mode,
        email,
        password,
        confirm,
    } = state;
    let submit = move || {
        let mode = mode.get_untracked();
        page.run(|| form.submit(move |values| submit(mode, values)))
    };
    let switch = move || {
        let next = if mode.get_untracked() == Mode::SignIn {
            Mode::SignUp
        } else {
            Mode::SignIn
        };
        mode.set(next);
        // The rules change with the mode: start them quiet again.
        let email = form.values_untracked().email;
        form.reset_with(Credentials {
            email,
            ..Credentials::default()
        });
    };
    layout::card()
        .test_id("sign_in-form")
        .child(labelled(
            "sign_in.email",
            email,
            input_shell(move || email.error().is_some())
                .placeholder("you@example.com")
                .keyboard_type(KeyboardType::Email)
                .auto_capitalize(AutoCapitalize::None)
                .auto_correct(false)
                .auto_fill(AutoFill::Email)
                .return_key_type(ReturnKeyType::Next)
                .test_id("sign_in-email"),
        ))
        .child(labelled(
            "sign_in.password",
            password,
            input_shell(move || password.error().is_some())
                .masked(true)
                .auto_capitalize(AutoCapitalize::None)
                .auto_correct(false)
                .auto_fill(AutoFill::Password)
                .return_key_type(ReturnKeyType::Done)
                .on_submit(move |_: &str| submit())
                .test_id("sign_in-password"),
        ))
        .child(when(
            move || mode.get() == Mode::SignUp,
            move || {
                labelled(
                    "sign_in.confirm",
                    confirm,
                    input_shell(move || confirm.error().is_some())
                        .masked(true)
                        .auto_capitalize(AutoCapitalize::None)
                        .auto_correct(false)
                        .auto_fill(AutoFill::NewPassword)
                        .return_key_type(ReturnKeyType::Done)
                        .on_submit(move |_: &str| submit())
                        .test_id("sign_in-confirm"),
                )
            },
        ))
        .child(text::muted(locale::text("sign_in.hint")))
        .child(when(
            move || form.error().is_some(),
            move || {
                message_banner(
                    move || form.error().unwrap_or_default().into(),
                    || theme().destructive,
                )
            },
        ))
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap_2()
                .child(button_with(
                    move || submit_label(mode.get(), form.is_submitting()),
                    ButtonVariant::Primary,
                    ButtonSize::Medium,
                    move || form.is_submitting(),
                    None,
                    submit,
                ))
                .child(view().test_id("sign_in-mode").child(button_with(
                    move || match mode.get() {
                        Mode::SignIn => locale::text("sign_in.to_sign_up")(),
                        Mode::SignUp => locale::text("sign_in.to_sign_in")(),
                    },
                    ButtonVariant::Ghost,
                    ButtonSize::Medium,
                    move || form.is_submitting(),
                    None,
                    switch,
                ))),
        )
}

fn submit_label(mode: Mode, submitting: bool) -> String {
    let key = match (mode, submitting) {
        (Mode::SignIn, false) => "sign_in.submit",
        (Mode::SignIn, true) => "sign_in.submitting",
        (Mode::SignUp, false) => "sign_in.sign_up_submit",
        (Mode::SignUp, true) => "sign_in.sign_up_submitting",
    };
    locale::text(key)()
}

/// A field's label, its input bound to the field, and its error.
fn labelled(
    label: &'static str,
    field: Field<Credentials, String>,
    input: Input,
) -> impl IntoElement {
    view()
        .flex_col()
        .gap_1p5()
        .child(text::label(locale::text(label)))
        .child(field.bind(input))
        .child(error_line(move || field.error()))
}

/// The submit: the session's sign-in or sign-up, its refusal on the form.
async fn submit(mode: Mode, values: Credentials) -> Result<(), SubmitError> {
    let result = match mode {
        Mode::SignIn => session::sign_in(&values.email, &values.password).await,
        Mode::SignUp => session::sign_up(&values.email, &values.password).await,
    };
    result
        .map(|_| ())
        .map_err(|error| SubmitError::form(refusal(&error)))
}

/// What the form says when the provider refuses: the app's words for the
/// codes it knows, the provider's otherwise.
fn refusal(error: &AppError) -> String {
    match error.code.as_ref() {
        "denied" => locale::text("sign_in.denied")(),
        "taken" => locale::text("sign_in.taken")(),
        _ => error.message.to_string(),
    }
}
