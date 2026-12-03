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

pub type AuthFut<'a, T> = Pin<Box<dyn Future<Output = Result<T, AppError>> + 'a>>;

pub const CALLBACK_SCHEME: &str = "nsh-starter";

pub const REDIRECT_URI: &str = "nsh-starter://auth/callback";

pub const REFRESH_MARGIN_SECS: i64 = 60;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ProviderId {
    Email,
    Google,
    Github,
    Oidc,
}

impl ProviderId {
    pub const SOCIAL: [ProviderId; 3] = [Self::Google, Self::Github, Self::Oidc];

    pub fn key(self) -> &'static str {
        match self {
            Self::Email => "email",
            Self::Google => "google",
            Self::Github => "github",
            Self::Oidc => "oidc",
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct AuthUser {
    pub id: SharedString,
    pub email: SharedString,
    pub display_name: SharedString,
}

#[derive(Clone, Debug)]
pub enum Grant {
    Password {
        email: String,
        password: SecretString,
    },
    SignUp {
        email: String,
        password: SecretString,
    },
    Code {
        code: SecretString,
        verifier: SecretString,
    },
}

pub trait AuthProvider: Send + Sync {
    fn id(&self) -> ProviderId;

    fn sign_in(&self, grant: Grant, now: i64) -> AuthFut<'_, TokenSet>;

    fn refresh<'a>(&'a self, tokens: &'a TokenSet, now: i64) -> AuthFut<'a, TokenSet>;

    fn revoke<'a>(&'a self, tokens: &'a TokenSet) -> AuthFut<'a, ()>;

    fn current_user<'a>(&'a self, tokens: &'a TokenSet, now: i64) -> AuthFut<'a, AuthUser>;
}

pub fn provider(id: ProviderId) -> Result<Arc<dyn AuthProvider>, AppError> {
    match id {
        ProviderId::Email => Ok(email::provider()),
        social => oauth::provider(social).map(|p| p as Arc<dyn AuthProvider>),
    }
}

static PROCESS_HTTP: OnceLock<Arc<dyn HttpService>> = OnceLock::new();

pub fn use_http_for_process(client: Arc<dyn HttpService>) {
    let _ = PROCESS_HTTP.set(client);
}

fn http_client() -> Arc<dyn HttpService> {
    PROCESS_HTTP.get().cloned().unwrap_or_else(http::client)
}
