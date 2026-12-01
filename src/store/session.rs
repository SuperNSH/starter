//! Who is signed in: the user the auth seam (`services::auth`) returned,
//! kept as a signal so every screen that shows it redraws on a change.
//! The session's token waits in the secret store (`services::secrets`), so
//! a relaunch resumes it; nothing is gated on a session.

use nsh_core::prelude::*;

use super::{config, errors};
use crate::error::AppError;
use crate::services::auth::{self, AuthUser};
use crate::services::secrets;

/// The secret store's key for the session token.
pub const TOKEN_KEY: &str = "session.token";

/// The signed-in user, if any.
#[derive(Clone, Default, PartialEq)]
struct Session(Option<AuthUser>);

/// The signed-in user, or `None`. Tracked.
pub fn user() -> Option<AuthUser> {
    global::<Session>().get().0
}

/// Signs in through the provider and keeps the user it returns, and its
/// token in the secret store. The error is the provider's (`"invalid"`
/// input, `"denied"` password); a store that cannot keep the token leaves
/// the session for this run only.
pub async fn sign_in(email: &str, password: &str) -> Result<AuthUser, AppError> {
    let provider = auth::provider();
    let user = provider.sign_in(email, password).await?;
    global::<Session>().set(Session(Some(user.clone())));
    if let Some(token) = provider.session_token() {
        match secrets::write(TOKEN_KEY, Some(&token)).await {
            Ok(()) => remember(true),
            Err(error) => errors::report_error(error),
        }
    }
    Ok(user)
}

/// Signs out of the provider, forgets the user and drops the token.
pub fn sign_out() {
    auth::provider().sign_out();
    global::<Session>().set(Session(None));
    remember(false);
    spawn(async {
        if let Err(error) = secrets::write(TOKEN_KEY, None).await {
            errors::report_error(error);
        }
    });
}

/// Resumes the last session at launch, when a token was kept.
pub fn restore() {
    if !config::peek().remember_session {
        return;
    }
    let owner = Owner::current();
    spawn(async move {
        let token = match secrets::read(TOKEN_KEY).await {
            Ok(token) => token,
            Err(error) => {
                errors::report_error(error);
                None
            }
        };
        if !owner.is_live() {
            return;
        }
        match token.and_then(|token| auth::provider().resume(&token)) {
            Some(user) => global::<Session>().set(Session(Some(user))),
            None => remember(false),
        }
    });
}

fn remember(on: bool) {
    let mut app_config = config::load();
    if app_config.remember_session != on {
        app_config.remember_session = on;
        if let Err(error) = config::save(&app_config) {
            errors::report_error(error);
        }
    }
}
