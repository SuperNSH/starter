//! The auth seam: one small trait so the real provider (Firebase Auth, in
//! another project) replaces [`MockAuthProvider`] in one file. The mock is
//! a fake local user: no network, no account, no credentials.

use std::future::Future;
use std::pin::Pin;
use std::sync::{Arc, Mutex};

use nsh_core::element::SharedString;

use crate::error::AppError;

/// A sign-in in flight, boxed so the trait stays object-safe.
pub type AuthFut<'a> = Pin<Box<dyn Future<Output = Result<AuthUser, AppError>> + 'a>>;

/// Who is signed in.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct AuthUser {
    /// The provider's id for the user (the mock's is always the same).
    pub id: SharedString,
    /// The email they signed in with.
    pub email: SharedString,
    /// What the app shows.
    pub display_name: SharedString,
}

/// The app's identity provider.
pub trait AuthProvider: Send + Sync {
    /// The signed-in user, or `None`.
    fn current_user(&self) -> Option<AuthUser>;

    /// Signs in with `email` and `password`. The failure is an
    /// [`AppError`] with code `"invalid"` (bad input) or the provider's
    /// own; no provider here ever sees a real credential.
    fn sign_in(&self, email: &str, password: &str) -> AuthFut<'_>;

    /// Signs out. After it, [`AuthProvider::current_user`] is `None`.
    fn sign_out(&self);

    /// The signed-in session's token, for the secret store
    /// (`services::secrets`); `None` while signed out.
    fn session_token(&self) -> Option<String>;

    /// Signs the user of a stored `token` back in, `None` when the token
    /// is no longer good.
    fn resume(&self, token: &str) -> Option<AuthUser>;
}

/// The local mock: any well-formed email and a non-empty password signs in
/// a fake user, kept in memory only. [`MockAuthProvider::REJECTED_PASSWORD`]
/// is refused as a real provider refuses a wrong password.
#[derive(Debug, Default)]
pub struct MockAuthProvider {
    user: Mutex<Option<AuthUser>>,
}

impl MockAuthProvider {
    /// The id every mock user gets.
    const MOCK_ID: &'static str = "mock-user-1";

    /// The display name the mock user gets.
    const MOCK_NAME: &'static str = "Mock User";

    /// The one password the mock refuses, with code `"denied"`, so the
    /// server-error path can be seen without a server.
    pub const REJECTED_PASSWORD: &'static str = "wrong-password";

    /// What a mock token starts with; the email follows.
    const TOKEN_PREFIX: &'static str = "mock-session:";

    fn user_for(email: &str) -> AuthUser {
        AuthUser {
            id: Self::MOCK_ID.into(),
            email: email.to_owned().into(),
            display_name: Self::MOCK_NAME.into(),
        }
    }
}

impl AuthProvider for MockAuthProvider {
    fn current_user(&self) -> Option<AuthUser> {
        self.user.lock().expect("mock user").clone()
    }

    fn sign_in(&self, email: &str, password: &str) -> AuthFut<'_> {
        let email = email.trim().to_owned();
        let password = password.to_owned();
        Box::pin(async move {
            if crate::services::validation::email_error(&email).is_some() {
                return Err(AppError::new("invalid", "Enter a valid email address"));
            }
            if password.is_empty() {
                return Err(AppError::new("invalid", "Enter a password"));
            }
            if password == Self::REJECTED_PASSWORD {
                return Err(AppError::new("denied", "Wrong email or password"));
            }
            let user = Self::user_for(&email);
            *self.user.lock().expect("mock user") = Some(user.clone());
            Ok(user)
        })
    }

    fn sign_out(&self) {
        *self.user.lock().expect("mock user") = None;
    }

    fn session_token(&self) -> Option<String> {
        self.current_user()
            .map(|user| format!("{}{}", Self::TOKEN_PREFIX, user.email))
    }

    fn resume(&self, token: &str) -> Option<AuthUser> {
        let email = token.strip_prefix(Self::TOKEN_PREFIX)?;
        crate::services::validation::email_error(email)
            .is_none()
            .then(|| {
                let user = Self::user_for(email);
                *self.user.lock().expect("mock user") = Some(user.clone());
                user
            })
    }
}

/// The app's shared provider. Swapping the implementation means editing
/// this file's `PROVIDER` line; call sites never change.
pub fn provider() -> Arc<dyn AuthProvider> {
    static PROVIDER: std::sync::LazyLock<Arc<dyn AuthProvider>> =
        std::sync::LazyLock::new(|| Arc::new(MockAuthProvider::default()));
    PROVIDER.clone()
}
