//! The session: a state machine (signed out, signing in, signed in,
//! refreshing, error) over the auth seam (`services::auth`). Tokens live
//! only in the secret store (`services::secrets`); the signal holds who is
//! signed in and when the access token ends. A timer refreshes it
//! [`auth::REFRESH_MARGIN_SECS`] before that, on the engine's clock.
//!
//! Auth work runs under a detached owner: leaving the sign-in page while a
//! browser step or a hash runs must not strand the state in `SigningIn`.

use std::time::Duration;

use nsh_core::prelude::*;
use nsh_oauth2::{AuthSessionOutcome, AuthSessionRequest, close_auth_session, open_auth_session};

use super::{config, errors};
use crate::error::AppError;
use crate::services::auth::{
    self, AuthProvider, AuthUser, Grant, ProviderId, SecretString, TokenSet, oauth,
};
use crate::services::{analytics, secrets, time};

/// The secret store's key for the session's [`TokenSet`].
pub const TOKENS_KEY: &str = "session.tokens";

/// How long a refresh that could not reach the provider waits to try again.
const RETRY_SECS: i64 = 30;

/// Who is signed in, through which provider, until when.
#[derive(Clone, Debug, PartialEq)]
pub struct Account {
    /// The user.
    pub user: AuthUser,
    /// Who signed them in.
    pub provider: ProviderId,
    /// When the access token ends, in Unix seconds; `None` when it does not.
    pub expires_at: Option<i64>,
}

/// Where the session is.
#[derive(Clone, Debug, Default, PartialEq)]
pub enum SessionState {
    /// No one is signed in.
    #[default]
    SignedOut,
    /// A sign-in through this provider is under way.
    SigningIn(ProviderId),
    /// Signed in.
    SignedIn(Account),
    /// Signed in, trading the refresh token for a new access token.
    Refreshing(Account),
    /// The last sign-in or refresh failed; no one is signed in.
    Error(AppError),
}

#[derive(Clone, Default, PartialEq)]
struct Session(SessionState);

/// Bumped whenever a refresh timer is set or the session ends, so only the
/// newest timer acts.
#[derive(Clone, Copy, Default, PartialEq)]
struct RefreshTimer(u64);

/// The session's state. Tracked.
pub fn state() -> SessionState {
    global::<Session>().get().0
}

fn set(state: SessionState) {
    global::<Session>().set(Session(state));
}

/// The signed-in account (also while it refreshes), or `None`. Tracked.
pub fn account() -> Option<Account> {
    match state() {
        SessionState::SignedIn(account) | SessionState::Refreshing(account) => Some(account),
        _ => None,
    }
}

/// The signed-in user, or `None`. Tracked.
pub fn user() -> Option<AuthUser> {
    account().map(|account| account.user)
}

/// Whether a sign-in is under way. Tracked.
pub fn signing_in() -> Option<ProviderId> {
    match state() {
        SessionState::SigningIn(id) => Some(id),
        _ => None,
    }
}

fn now() -> i64 {
    (time::now_ms() / 1000.0).floor() as i64
}

/// Runs `work` under a detached owner and awaits it there.
async fn detached<T: 'static>(work: impl Future<Output = T> + 'static) -> T {
    Owner::detached().run(|| spawn(work)).await
}

/// Signs in with an email and password.
pub async fn sign_in(email: &str, password: &str) -> Result<AuthUser, AppError> {
    let grant = Grant::Password {
        email: email.to_owned(),
        password: SecretString::new(password),
    };
    detached(password_flow(grant)).await
}

/// Makes an account and signs it in.
pub async fn sign_up(email: &str, password: &str) -> Result<AuthUser, AppError> {
    let grant = Grant::SignUp {
        email: email.to_owned(),
        password: SecretString::new(password),
    };
    detached(password_flow(grant)).await
}

async fn password_flow(grant: Grant) -> Result<AuthUser, AppError> {
    set(SessionState::SigningIn(ProviderId::Email));
    let provider = auth::provider(ProviderId::Email)?;
    let result = match provider.sign_in(grant, now()).await {
        Ok(tokens) => finish(provider.as_ref(), tokens).await,
        Err(error) => Err(error),
    };
    // The form shows a refused password itself.
    if result.is_err() {
        set(SessionState::SignedOut);
    }
    result
}

/// Signs in through `id`'s page in the browser (`open_auth_session`). A
/// failure is the state's [`SessionState::Error`]; a cancel signs no one in.
pub fn sign_in_with(id: ProviderId) {
    Owner::detached().run(|| {
        spawn(async move {
            set(SessionState::SigningIn(id));
            match browser_flow(id).await {
                Ok(_) => {}
                Err(error) if error.code == "cancelled" => set(SessionState::SignedOut),
                Err(error) => set(SessionState::Error(error)),
            }
        })
    });
}

async fn browser_flow(id: ProviderId) -> Result<AuthUser, AppError> {
    let provider = oauth::provider(id)?;
    let launch = provider.launch().await?;
    let request = AuthSessionRequest::new(launch.url.clone(), launch.callback_scheme.clone());
    let url = match open_auth_session(request).await {
        Ok(AuthSessionOutcome::Completed(url)) => url,
        Ok(_) => return Err(AppError::new("cancelled", "Sign-in cancelled")),
        Err(error) => {
            let code = match error.code.as_deref() {
                Some(nsh_core::element::codes::UNAVAILABLE) => "unavailable",
                Some(nsh_core::element::codes::ACCESS_DENIED) => "not_granted",
                _ => "browser",
            };
            return Err(AppError::new(code, error.message));
        }
    };
    // A sign-out while the page showed ends the flow here.
    if signing_in() != Some(id) {
        return Err(AppError::new("cancelled", "Sign-in cancelled"));
    }
    let grant = launch.accept(&url)?;
    let tokens = provider.sign_in(grant, now()).await?;
    finish(provider.as_ref(), tokens).await
}

/// Asks who `tokens` belong to, keeps them in the secret store and signs
/// the user in. With no secret store the sign-in fails: tokens go nowhere
/// else.
async fn finish(provider: &dyn AuthProvider, tokens: TokenSet) -> Result<AuthUser, AppError> {
    let user = provider.current_user(&tokens, now()).await?;
    secrets::write(TOKENS_KEY, Some(&tokens.to_json())).await?;
    signed_in(Account {
        user: user.clone(),
        provider: provider.id(),
        expires_at: tokens.expires_at,
    });
    remember(true);
    Ok(user)
}

fn signed_in(account: Account) {
    analytics::track(
        "sign_in",
        serde_json::json!({ "provider": format!("{:?}", account.provider) }),
    );
    let expires_at = account.expires_at;
    set(SessionState::SignedIn(account));
    if let Some(end) = expires_at {
        refresh_at(end - auth::REFRESH_MARGIN_SECS);
    }
}

/// Sets the refresh timer for `when` (Unix seconds), replacing any other.
fn refresh_at(when: i64) {
    let timer = global::<RefreshTimer>();
    let generation = timer.get_untracked().0 + 1;
    timer.set(RefreshTimer(generation));
    let delay = Duration::from_secs((when - now()).max(0) as u64);
    Owner::detached().run(|| {
        set_timeout(delay, move || {
            if global::<RefreshTimer>().get_untracked().0 == generation {
                spawn(refresh());
            }
        })
    });
}

/// Trades the refresh token for a new access token. A provider that says
/// the session is over signs the user out; one that cannot be reached is
/// tried again soon.
async fn refresh() {
    let Some(account) = global::<Session>().get_untracked().0.signed_in() else {
        return;
    };
    set(SessionState::Refreshing(account.clone()));
    match refreshed(account.provider).await {
        Ok(tokens) => signed_in(Account {
            expires_at: tokens.expires_at,
            ..account
        }),
        Err(error) if error.code == "expired" => {
            forget_tokens();
            remember(false);
            set(SessionState::Error(error));
        }
        Err(error) => {
            errors::report_error(error);
            set(SessionState::SignedIn(account));
            refresh_at(now() + RETRY_SECS);
        }
    }
}

async fn refreshed(id: ProviderId) -> Result<TokenSet, AppError> {
    let tokens = stored_tokens()
        .await?
        .ok_or_else(|| AppError::new("expired", "The session's tokens are gone"))?;
    let fresh = auth::provider(id)?.refresh(&tokens, now()).await?;
    secrets::write(TOKENS_KEY, Some(&fresh.to_json())).await?;
    Ok(fresh)
}

async fn stored_tokens() -> Result<Option<TokenSet>, AppError> {
    Ok(secrets::read(TOKENS_KEY)
        .await?
        .and_then(|raw| TokenSet::from_json(&raw)))
}

impl SessionState {
    fn signed_in(self) -> Option<Account> {
        match self {
            SessionState::SignedIn(account) => Some(account),
            _ => None,
        }
    }
}

/// Signs out: forgets the user and drops the tokens, then tells the
/// provider (revoke), which may fail unseen.
pub fn sign_out() {
    let timer = global::<RefreshTimer>();
    timer.set(RefreshTimer(timer.get_untracked().0 + 1));
    if signing_in().is_some() {
        close_auth_session();
    }
    set(SessionState::SignedOut);
    remember(false);
    forget_tokens();
}

pub fn pause_refresh() {
    let timer = global::<RefreshTimer>();
    timer.set(RefreshTimer(timer.get_untracked().0 + 1));
}

/// Removes the tokens from the secret store and revokes them.
fn forget_tokens() {
    Owner::detached().run(|| {
        spawn(async {
            let tokens = match stored_tokens().await {
                Ok(tokens) => tokens,
                Err(error) => return errors::report_error(error),
            };
            if let Err(error) = secrets::write(TOKENS_KEY, None).await {
                return errors::report_error(error);
            }
            let Some(tokens) = tokens else { return };
            let revoked = match auth::provider(tokens.provider) {
                Ok(provider) => provider.revoke(&tokens).await,
                Err(error) => Err(error),
            };
            if let Err(error) = revoked {
                log::warn!("revoke failed: {} ({})", error.message, error.code);
            }
        })
    });
}

/// Resumes the last session at launch, when one was kept: its tokens,
/// refreshed first when they are about to end.
pub fn restore() {
    if !config::peek().remember_session {
        return;
    }
    Owner::detached().run(|| {
        spawn(async {
            match resumed().await {
                Ok(Some(account)) => signed_in(account),
                Ok(None) => remember(false),
                Err(error) => {
                    if error.code != "expired" {
                        errors::report_error(error);
                    }
                    remember(false);
                }
            }
        })
    });
}

async fn resumed() -> Result<Option<Account>, AppError> {
    let Some(mut tokens) = stored_tokens().await? else {
        return Ok(None);
    };
    let provider = auth::provider(tokens.provider)?;
    if tokens.needs_refresh(now(), auth::REFRESH_MARGIN_SECS) {
        tokens = provider.refresh(&tokens, now()).await?;
        secrets::write(TOKENS_KEY, Some(&tokens.to_json())).await?;
    }
    let user = provider.current_user(&tokens, now()).await?;
    Ok(Some(Account {
        user,
        provider: provider.id(),
        expires_at: tokens.expires_at,
    }))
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
