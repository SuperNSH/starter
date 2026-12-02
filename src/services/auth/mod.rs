//! The auth seam: one [`AuthProvider`] trait with two local implementations.
//!
//! - `email`: a demo email-and-password backend on this device (Argon2id
//!   hashes in the secret store, signed deterministic tokens). A real
//!   backend replaces it in one file.
//! - `oauth`: OAuth 2 / OpenID Connect with PKCE for Google, GitHub and any
//!   OIDC issuer, configured in `providers.json` (`config`). Its browser
//!   step is the store's (`open_auth_session` needs the engine); this module
//!   builds the request and checks the callback.
//!
//! Tokens are [`TokenSet`]s of [`SecretString`]s and live only in the secret
//! store (`services::secrets`). Times are Unix seconds passed in by the
//! caller, so the engine's clock (a test's manual one) is the only clock.

pub mod config;
pub mod email;
pub mod oauth;
pub mod pkce;
pub mod token;

use std::future::Future;
use std::pin::Pin;
use std::sync::{Arc, OnceLock};

use nsh_core::element::SharedString;
use serde::{Deserialize, Serialize};

use crate::error::AppError;
use crate::services::http::{self, HttpService};

pub use token::{SecretString, TokenSet};

/// An auth call in flight, boxed so the trait stays object-safe.
pub type AuthFut<'a, T> = Pin<Box<dyn Future<Output = Result<T, AppError>> + 'a>>;

/// The scheme the browser step's callback comes back on (`nsh.json`
/// `schemes` claims it; iOS needs no claim).
pub const CALLBACK_SCHEME: &str = "nsh-starter";

/// The redirect URI registered with each provider.
pub const REDIRECT_URI: &str = "nsh-starter://auth/callback";

/// Seconds before an access token ends when the store refreshes it.
pub const REFRESH_MARGIN_SECS: i64 = 60;

/// Who issued a session.
#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ProviderId {
    /// The email-and-password backend.
    Email,
    /// Google, over OpenID Connect.
    Google,
    /// GitHub, over OAuth 2.
    Github,
    /// Any OpenID Connect issuer.
    Oidc,
}

impl ProviderId {
    /// The browser-based providers, in the order the sign-in page lists them.
    pub const SOCIAL: [ProviderId; 3] = [Self::Google, Self::Github, Self::Oidc];

    /// Its key in `providers.json`, ids and translation keys.
    pub fn key(self) -> &'static str {
        match self {
            Self::Email => "email",
            Self::Google => "google",
            Self::Github => "github",
            Self::Oidc => "oidc",
        }
    }
}

/// Who is signed in.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct AuthUser {
    /// The provider's id for the user.
    pub id: SharedString,
    /// Their email, empty when the provider keeps it private.
    pub email: SharedString,
    /// What the app shows.
    pub display_name: SharedString,
}

/// What a sign-in presents.
#[derive(Clone, Debug)]
pub enum Grant {
    /// An existing account's email and password.
    Password {
        /// The account's email.
        email: String,
        /// Its password.
        password: SecretString,
    },
    /// A new account.
    SignUp {
        /// The new account's email.
        email: String,
        /// Its password.
        password: SecretString,
    },
    /// An authorization code from the browser step (RFC 6749 4.1.3).
    Code {
        /// The callback's code.
        code: SecretString,
        /// The PKCE verifier of the request that got it.
        verifier: SecretString,
    },
}

/// An identity provider. Failures are [`AppError`]s whose code the pages
/// word: `invalid`, `denied`, `taken`, `expired`, `unsupported`, `network`.
pub trait AuthProvider: Send + Sync {
    /// Which provider this is.
    fn id(&self) -> ProviderId;

    /// Trades `grant` for tokens at `now`.
    fn sign_in(&self, grant: Grant, now: i64) -> AuthFut<'_, TokenSet>;

    /// New tokens for `tokens`' refresh token, `expired` when it is no
    /// longer good.
    fn refresh<'a>(&'a self, tokens: &'a TokenSet, now: i64) -> AuthFut<'a, TokenSet>;

    /// Tells the provider the tokens are done with.
    fn revoke<'a>(&'a self, tokens: &'a TokenSet) -> AuthFut<'a, ()>;

    /// Whom `tokens` belong to, `expired` when the access token is not good.
    fn current_user<'a>(&'a self, tokens: &'a TokenSet, now: i64) -> AuthFut<'a, AuthUser>;
}

/// The provider for `id`: the email backend, or a configured social one
/// (`not_configured` otherwise).
pub fn provider(id: ProviderId) -> Result<Arc<dyn AuthProvider>, AppError> {
    match id {
        ProviderId::Email => Ok(email::provider()),
        social => oauth::provider(social).map(|p| p as Arc<dyn AuthProvider>),
    }
}

/// An HTTP client the auth calls of this process use instead of the app's:
/// tests set a fake token endpoint so no test reaches the network.
static PROCESS_HTTP: OnceLock<Arc<dyn HttpService>> = OnceLock::new();

/// Routes every auth request of this process to `client` (first call wins).
pub fn use_http_for_process(client: Arc<dyn HttpService>) {
    let _ = PROCESS_HTTP.set(client);
}

/// The client auth calls go through.
fn http_client() -> Arc<dyn HttpService> {
    PROCESS_HTTP.get().cloned().unwrap_or_else(http::client)
}
