//! The provider chooser: "Continue with Google / GitHub / OIDC", each
//! enabled only when `providers.json` configures it and the platform can
//! run the browser step; otherwise the row says why.

use nsh_base::theme;
use nsh_core::prelude::*;

use crate::services::auth::ProviderId;
use crate::services::auth::oauth::{self, Availability};
use crate::store::locale;
use crate::store::session::{self, SessionState};
use crate::ui::button::{ButtonSize, ButtonVariant, button_with};
use crate::ui::form::message_banner;
use crate::ui::{layout, text};

/// The card of provider buttons, and the last browser sign-in's failure.
pub fn provider_chooser() -> impl IntoElement {
    ProviderId::SOCIAL.into_iter().fold(
        layout::card()
            .test_id("sign_in-providers")
            .child(text::section_title(locale::text("sign_in.or")))
            .child(when(
                || matches!(session::state(), SessionState::Error(_)),
                || message_banner(failure, || theme().destructive),
            )),
        |card, id| card.child(provider_row(id)),
    )
}

/// What the last browser sign-in's failure says.
fn failure() -> SharedString {
    let SessionState::Error(error) = session::state() else {
        return SharedString::default();
    };
    let key = match error.code.as_ref() {
        "state_mismatch" => "sign_in.error.state_mismatch",
        "unavailable" => "sign_in.error.unavailable",
        "expired" => "sign_in.error.expired",
        _ => return error.message,
    };
    locale::text(key)().into()
}

fn with_name(key: &'static str, id: ProviderId) -> String {
    locale::text(key)().replace("{name}", &oauth::label(id))
}

/// One provider: its button, and why it is off when it is.
fn provider_row(id: ProviderId) -> impl IntoElement {
    let availability = oauth::availability(id);
    let waiting = move || session::signing_in() == Some(id);
    let busy = move || session::signing_in().is_some();
    let reason = match availability {
        Availability::Ready => None,
        Availability::NotConfigured => Some("sign_in.provider.not_configured"),
        Availability::NotGranted => Some("sign_in.provider.not_granted"),
        Availability::NoCallback => Some("sign_in.provider.no_callback"),
    };
    let row = view()
        .flex_col()
        .gap_1()
        .test_id(&format!("sign_in-provider-{}", id.key()))
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap_2()
                .child(button_with(
                    move || {
                        if waiting() {
                            with_name("sign_in.provider.waiting", id)
                        } else {
                            with_name("sign_in.provider.continue", id)
                        }
                    },
                    ButtonVariant::Outline,
                    ButtonSize::Medium,
                    move || reason.is_some() || busy(),
                    None,
                    move || session::sign_in_with(id),
                ))
                .child(when(waiting, || {
                    button_with(
                        locale::text("sign_in.provider.cancel"),
                        ButtonVariant::Ghost,
                        ButtonSize::Medium,
                        false,
                        None,
                        session::sign_out,
                    )
                })),
        );
    match reason {
        Some(key) => row.child(text::muted(locale::text(key))),
        None => row,
    }
}
