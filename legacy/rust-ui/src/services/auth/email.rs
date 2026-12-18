use std::collections::BTreeMap;
use std::sync::{Arc, LazyLock, Mutex};

use argon2::{Algorithm, Argon2, Params, Version};
use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use serde::{Deserialize, Serialize};
use sha2::Digest as _;

use super::pkce::{encode, random_bytes};
use super::{AuthFut, AuthProvider, AuthUser, Grant, ProviderId, SecretString, TokenSet};
use crate::error::AppError;
use crate::services::{secrets, validation};

pub const ACCOUNTS_KEY: &str = "auth.demo";

pub const ACCESS_TTL_SECS: i64 = 15 * 60;

const REFRESH_TTL_SECS: i64 = 30 * 24 * 60 * 60;

pub const DEMO_EMAIL: &str = "ada@example.com";
const DEMO_PASSWORD: &str = "hunter22";

const MAX_REVOKED: usize = 64;

#[derive(Clone, Default, Serialize, Deserialize)]
struct Accounts {
    key: String,
    users: BTreeMap<String, Account>,
    revoked: Vec<String>,
    #[serde(default)]
    sessions: u64,
}

#[derive(Clone, Serialize, Deserialize)]
struct Account {
    id: String,
    hash: String,
}

static ACCOUNTS: Mutex<Option<Accounts>> = Mutex::new(None);

#[derive(Debug, Default)]
pub struct EmailProvider;

pub fn provider() -> Arc<dyn AuthProvider> {
    static PROVIDER: LazyLock<Arc<dyn AuthProvider>> = LazyLock::new(|| Arc::new(EmailProvider));
    PROVIDER.clone()
}

fn argon2() -> Argon2<'static> {
    let params = Params::new(8 * 1024, 2, 1, Some(32)).expect("argon2 parameters in range");
    Argon2::new(Algorithm::Argon2id, Version::V0x13, params)
}

fn hash_password(password: &str) -> Result<String, AppError> {
    let salt = &random_bytes()?[..16];
    let mut hash = [0u8; 32];
    argon2()
        .hash_password_into(password.as_bytes(), salt, &mut hash)
        .map_err(|error| {
            AppError::new("hash", "The password could not be hashed").detail(error.to_string())
        })?;
    Ok(format!("v1${}${}", encode(salt), encode(&hash)))
}

fn verify_password(password: &str, stored: &str) -> bool {
    let Some((salt, expected)) = stored
        .strip_prefix("v1$")
        .and_then(|rest| rest.split_once('$'))
    else {
        return false;
    };
    let (Ok(salt), Ok(expected)) = (
        URL_SAFE_NO_PAD.decode(salt),
        URL_SAFE_NO_PAD.decode(expected),
    ) else {
        return false;
    };
    let mut actual = vec![0u8; expected.len()];
    argon2()
        .hash_password_into(password.as_bytes(), &salt, &mut actual)
        .is_ok()
        && constant_time_eq(&actual, &expected)
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    a.len() == b.len() && a.iter().zip(b).fold(0u8, |diff, (x, y)| diff | (x ^ y)) == 0
}

fn mac(key: &str, payload: &str) -> String {
    let mut digest = sha2::Sha256::new();
    digest.update(key.as_bytes());
    digest.update(b"|");
    digest.update(payload.as_bytes());
    encode(&digest.finalize())
}

fn sign(key: &str, kind: &str, user: &str, expires: i64) -> String {
    let payload = format!("demo-{kind}.{user}.{expires}");
    format!("{payload}.{}", mac(key, &payload))
}

fn check(accounts: &Accounts, token: &str, kind: &str, now: i64) -> Option<String> {
    let (payload, signature) = token.rsplit_once('.')?;
    let rest = payload.strip_prefix(&format!("demo-{kind}."))?;
    let (user, expires) = rest.rsplit_once('.')?;
    let expires: i64 = expires.parse().ok()?;
    let good = constant_time_eq(mac(&accounts.key, payload).as_bytes(), signature.as_bytes())
        && now < expires
        && !accounts.revoked.iter().any(|r| r == signature);
    good.then(|| user.to_owned())
}

fn issue(accounts: &Accounts, user: &str, now: i64, refresh: Option<SecretString>) -> TokenSet {
    let expires = now + ACCESS_TTL_SECS;
    TokenSet {
        provider: ProviderId::Email,
        access: SecretString::new(sign(&accounts.key, "access", user, expires)),
        refresh: Some(refresh.unwrap_or_else(|| {
            SecretString::new(sign(&accounts.key, "refresh", user, now + REFRESH_TTL_SECS))
        })),
        id_token: None,
        expires_at: Some(expires),
    }
}

fn user_of(subject: &str) -> &str {
    subject.split('~').next().unwrap_or(subject)
}

async fn begin(user: &str, now: i64) -> Result<TokenSet, AppError> {
    let mut session = 0;
    update(|accounts| {
        accounts.sessions += 1;
        session = accounts.sessions;
    })
    .await?;
    Ok(issue(
        &accounts().await?,
        &format!("{user}~{session}"),
        now,
        None,
    ))
}

fn expired() -> AppError {
    AppError::new("expired", "The session has ended; sign in again")
}

async fn accounts() -> Result<Accounts, AppError> {
    if let Some(accounts) = ACCOUNTS.lock().expect("accounts").clone() {
        return Ok(accounts);
    }
    let stored = secrets::read(ACCOUNTS_KEY).await?;
    let loaded = match stored.and_then(|raw| serde_json::from_str::<Accounts>(&raw).ok()) {
        Some(accounts) => accounts,
        None => {
            let mut fresh = Accounts {
                key: encode(&random_bytes()?),
                ..Accounts::default()
            };
            fresh.users.insert(
                DEMO_EMAIL.to_owned(),
                Account {
                    id: "u1".into(),
                    hash: hash_password(DEMO_PASSWORD)?,
                },
            );
            persist(&fresh).await?;
            fresh
        }
    };
    Ok(ACCOUNTS
        .lock()
        .expect("accounts")
        .get_or_insert(loaded)
        .clone())
}

async fn update(change: impl FnOnce(&mut Accounts)) -> Result<(), AppError> {
    accounts().await?;
    let snapshot = {
        let mut guard = ACCOUNTS.lock().expect("accounts");
        let accounts = guard.as_mut().expect("loaded above");
        change(accounts);
        accounts.clone()
    };
    persist(&snapshot).await
}

async fn persist(accounts: &Accounts) -> Result<(), AppError> {
    let raw = serde_json::to_string(accounts).expect("accounts serialize");
    secrets::write(ACCOUNTS_KEY, Some(&raw)).await
}

fn checked_email(email: &str) -> Result<String, AppError> {
    match validation::email_error(email) {
        Some(reason) => Err(AppError::new("invalid", reason)),
        None => Ok(email.trim().to_lowercase()),
    }
}

impl EmailProvider {
    async fn sign_up(&self, email: &str, password: &str, now: i64) -> Result<TokenSet, AppError> {
        let email = checked_email(email)?;
        if let Some(reason) = validation::password_error(password) {
            return Err(AppError::new("invalid", reason));
        }
        if accounts().await?.users.contains_key(&email) {
            return Err(AppError::new("taken", "An account with this email exists"));
        }
        let hash = hash_password(password)?;
        let mut taken = false;
        let mut id = String::new();
        update(|accounts| {
            taken = accounts.users.contains_key(&email);
            if !taken {
                id = format!("u{}", accounts.users.len() + 1);
                let account = Account {
                    id: id.clone(),
                    hash,
                };
                accounts.users.insert(email.clone(), account);
            }
        })
        .await?;
        if taken {
            return Err(AppError::new("taken", "An account with this email exists"));
        }
        begin(&id, now).await
    }

    async fn sign_in(&self, email: &str, password: &str, now: i64) -> Result<TokenSet, AppError> {
        let email = checked_email(email)?;
        if password.is_empty() {
            return Err(AppError::new("invalid", "Enter a password"));
        }
        let accounts = accounts().await?;
        match accounts.users.get(&email) {
            Some(account) if verify_password(password, &account.hash) => {
                begin(&account.id, now).await
            }
            _ => Err(AppError::new("denied", "Wrong email or password")),
        }
    }
}

impl AuthProvider for EmailProvider {
    fn id(&self) -> ProviderId {
        ProviderId::Email
    }

    fn sign_in(&self, grant: Grant, now: i64) -> AuthFut<'_, TokenSet> {
        Box::pin(async move {
            match grant {
                Grant::Password { email, password } => {
                    self.sign_in(&email, password.expose(), now).await
                }
                Grant::SignUp { email, password } => {
                    self.sign_up(&email, password.expose(), now).await
                }
                Grant::Code { .. } => Err(AppError::new(
                    "unsupported",
                    "Email accounts take a password",
                )),
            }
        })
    }

    fn refresh<'a>(&'a self, tokens: &'a TokenSet, now: i64) -> AuthFut<'a, TokenSet> {
        Box::pin(async move {
            let accounts = accounts().await?;
            let refresh = tokens.refresh.clone().ok_or_else(expired)?;
            let user = check(&accounts, refresh.expose(), "refresh", now).ok_or_else(expired)?;
            if !accounts.users.values().any(|a| a.id == user_of(&user)) {
                return Err(expired());
            }
            Ok(issue(&accounts, &user, now, Some(refresh)))
        })
    }

    fn revoke<'a>(&'a self, tokens: &'a TokenSet) -> AuthFut<'a, ()> {
        Box::pin(async move {
            let signatures: Vec<String> = [Some(&tokens.access), tokens.refresh.as_ref()]
                .into_iter()
                .flatten()
                .filter_map(|t| t.expose().rsplit_once('.').map(|(_, s)| s.to_owned()))
                .collect();
            update(|accounts| {
                accounts.revoked.extend(signatures);
                let excess = accounts.revoked.len().saturating_sub(MAX_REVOKED);
                accounts.revoked.drain(..excess);
            })
            .await
        })
    }

    fn current_user<'a>(&'a self, tokens: &'a TokenSet, now: i64) -> AuthFut<'a, AuthUser> {
        Box::pin(async move {
            let accounts = accounts().await?;
            let subject =
                check(&accounts, tokens.access.expose(), "access", now).ok_or_else(expired)?;
            let user = user_of(&subject);
            let (email, _) = accounts
                .users
                .iter()
                .find(|(_, account)| account.id == user)
                .ok_or_else(expired)?;
            let name = email.split('@').next().unwrap_or(email);
            Ok(AuthUser {
                id: user.to_owned().into(),
                email: email.clone().into(),
                display_name: name.to_owned().into(),
            })
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn accounts() -> Accounts {
        Accounts {
            key: "test-key".into(),
            ..Accounts::default()
        }
    }

    #[test]
    fn a_hash_checks_its_password_only() {
        let stored = hash_password("correct horse").unwrap();
        assert!(!stored.contains("correct horse"));
        assert!(verify_password("correct horse", &stored));
        assert!(!verify_password("wrong horse", &stored));
        assert!(!verify_password("correct horse", "garbage"));
        assert_ne!(stored, hash_password("correct horse").unwrap());
    }

    #[test]
    fn tokens_are_deterministic_signed_and_expire() {
        let mut accounts = accounts();
        let token = sign(&accounts.key, "access", "u1", 100);
        assert_eq!(token, sign(&accounts.key, "access", "u1", 100));
        assert_eq!(check(&accounts, &token, "access", 99), Some("u1".into()));
        assert_eq!(check(&accounts, &token, "access", 100), None);
        assert_eq!(check(&accounts, &token, "refresh", 50), None);
        let forged = token.replace(".u1.", ".u2.");
        assert_eq!(check(&accounts, &forged, "access", 50), None);
        let (_, signature) = token.rsplit_once('.').unwrap();
        accounts.revoked.push(signature.into());
        assert_eq!(check(&accounts, &token, "access", 50), None);
    }
}
