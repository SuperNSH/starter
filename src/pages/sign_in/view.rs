//! The sign-in page's layout: the email form and the provider chooser
//! while signed out, the account card while signed in.

use nsh_core::prelude::*;

use super::form::{clear, email_form, make_form};
use super::providers::provider_chooser;
use crate::services::auth::{ProviderId, oauth};
use crate::store::{locale, session};
use crate::ui::button::{ButtonSize, ButtonVariant, button_with};
use crate::ui::{layout, text};

/// The sign-in page.
pub fn sign_in_page() -> impl IntoElement {
    // Made here, not in the form's branch: a sign-in swaps the branch out
    // while the submit still runs, and the form's state must outlive that.
    let form = make_form();
    let page = Owner::current();
    layout::page_scroll(0.0).test_id("sign_in-scroll").child(
        layout::page_body()
            .max_w(px(480.0))
            .child(text::page_intro(
                locale::text("sign_in.title"),
                locale::text("sign_in.summary"),
            ))
            .child(
                when(
                    || session::user().is_some(),
                    move || {
                        account_card(move || {
                            session::sign_out();
                            clear(form);
                        })
                        .into_element()
                    },
                )
                .otherwise(move || {
                    view()
                        .flex_col()
                        .gap_4()
                        .child(email_form(form, page))
                        .child(provider_chooser())
                        .into_element()
                }),
            ),
    )
}

/// What a provider is called to a person.
fn provider_name(id: ProviderId) -> SharedString {
    match id {
        ProviderId::Email => locale::text("sign_in.provider.email")().into(),
        social => oauth::label(social),
    }
}

/// The signed-in user, through whom, and the way out.
fn account_card(sign_out: impl Fn() + 'static) -> impl IntoElement {
    layout::card()
        .test_id("sign_in-account")
        .child(text::section_title(locale::text("sign_in.signed_in")))
        .child(text::body(move || {
            session::user()
                .map(|user| user.display_name)
                .unwrap_or_default()
        }))
        .child(text::muted(move || {
            session::user().map(|user| user.email).unwrap_or_default()
        }))
        .child(text::muted(move || {
            let provider = session::account()
                .map(|account| provider_name(account.provider))
                .unwrap_or_default();
            locale::text("sign_in.provider_label")().replace("{name}", &provider)
        }))
        .child(view().flex_row().child(button_with(
            locale::text("sign_in.sign_out"),
            ButtonVariant::Outline,
            ButtonSize::Medium,
            false,
            None,
            sign_out,
        )))
}
