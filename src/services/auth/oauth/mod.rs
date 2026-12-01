//! OAuth 2 / OpenID Connect with PKCE (RFC 6749, 7636, 7009): Google and
//! any OIDC issuer through discovery, GitHub through its fixed endpoints.
//! [`OAuthProvider::launch`] builds the browser step's request; the store
//! opens it (`open_auth_session`) and hands the callback to
//! [`Launch::accept`]; the code exchange, refresh, revoke and user info go
//! through the http seam.

pub mod wire;

use std::sync::{Arc, LazyLock, Mutex};

use base64::Engine as _;
use nsh_core::element::{HttpRequest, HttpResponse, SharedString};

use super::config::{self, ClientConfig};
use super::pkce::{self, Pkce};
use super::{AuthFut, AuthProvider, AuthUser, Grant, ProviderId, SecretString, TokenSet};
use crate::error::AppError;
use crate::services::capabilities;
use wire::Endpoints;

const GOOGLE_ISSUER: &str = "https://accounts.google.com";
const GITHUB_API: &str = "https://api.github.com";

/// Whether a social provider's button can sign in here.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Availability {
    /// Configured, and the browser step can run.
    Ready,
    /// No client id in `providers.json`.
    NotConfigured,
    /// `nsh.json` does not grant `openUrl`, which the browser step needs.
    NotGranted,
    /// The web: a page hears only its own address, so no callback link of
    /// the app's scheme can come back to it.
    NoCallback,
}

/// Whether `id`'s button can sign in here.
pub fn availability(id: ProviderId) -> Availability {
    if config::get().client(id).is_none() {
        Availability::NotConfigured
    } else if cfg!(target_arch = "wasm32") {
        Availability::NoCallback
    } else if !capabilities::declared("openUrl") {
        Availability::NotGranted
    } else {
        Availability::Ready
    }
}

/// What `id`'s button is called after "Continue with": the configured name
/// of an OIDC issuer, else the provider's.
pub fn label(id: ProviderId) -> SharedString {
    let configured = config::get().client(id).and_then(|client| {
        client.name.clone().or_else(|| {
            client
                .issuer
                .as_deref()
                .and_then(|issuer| url::Url::parse(issuer).ok())
                .and_then(|url| url.host_str().map(str::to_owned))
        })
    });
    match (id, configured) {
        (ProviderId::Oidc, Some(name)) => name.into(),
        (ProviderId::Google, _) => "Google".into(),
        (ProviderId::Github, _) => "GitHub".into(),
        _ => "OpenID Connect".into(),
    }
}

/// One configured provider.
pub struct OAuthProvider {
    id: ProviderId,
    client: ClientConfig,
    /// Found by discovery on first use, or fixed (GitHub).
    endpoints: Mutex<Option<Endpoints>>,
}

/// The configured provider for `id`, `not_configured` otherwise.
pub fn provider(id: ProviderId) -> Result<Arc<OAuthProvider>, AppError> {
    static MADE: LazyLock<Mutex<Vec<Arc<OAuthProvider>>>> = LazyLock::new(Mutex::default);
    let client = config::get().client(id).ok_or_else(|| {
        AppError::new("not_configured", "This provider is not configured").detail(id.key())
    })?;
    let mut made = MADE.lock().expect("providers");
    if let Some(found) = made.iter().find(|p| p.id == id) {
        return Ok(found.clone());
    }
    let endpoints = (id == ProviderId::Github).then(|| Endpoints {
        authorize: "https://github.com/login/oauth/authorize".into(),
        token: "https://github.com/login/oauth/access_token".into(),
        userinfo: Some(format!("{GITHUB_API}/user")),
        revoke: None,
    });
    let made_now = Arc::new(OAuthProvider {
        id,
        client: client.clone(),
        endpoints: Mutex::new(endpoints),
    });
    made.push(made_now.clone());
    Ok(made_now)
}

/// A browser step under way: what to open, and what its callback must carry.
#[derive(Debug)]
pub struct Launch {
    /// The authorization request URL.
    pub url: String,
    /// The scheme the callback comes back on.
    pub callback_scheme: String,
    state: SecretString,
    pkce: Pkce,
    redirect_uri: String,
}

impl Launch {
    /// The grant for the callback `url`, refused (`state_mismatch`) unless
    /// it carries this launch's state.
    pub fn accept(&self, url: &str) -> Result<Grant, AppError> {
        let code = wire::parse_callback(url, &self.redirect_uri, &self.state)?;
        Ok(Grant::Code {
            code,
            verifier: self.pkce.verifier.clone(),
        })
    }
}

fn failed(response: &HttpResponse, what: &str) -> AppError {
    let code = if response.status() == 401 {
        "expired"
    } else {
        "network"
    };
    AppError::new(code, format!("The provider refused the {what}"))
        .detail(format!("HTTP {}", response.status()))
}

impl OAuthProvider {
    fn issuer(&self) -> String {
        match self.id {
            ProviderId::Google => GOOGLE_ISSUER.to_owned(),
            _ => self.client.issuer.clone().unwrap_or_default(),
        }
    }

    fn redirect_uri(&self) -> &str {
        self.client
            .redirect_uri
            .as_deref()
            .unwrap_or(super::REDIRECT_URI)
    }

    fn scopes(&self) -> String {
        match &self.client.scopes {
            Some(scopes) => scopes.join(" "),
            None if self.id == ProviderId::Github => "read:user user:email".into(),
            None => "openid email profile".into(),
        }
    }

    /// The endpoints, discovered on first use for an OIDC provider.
    async fn endpoints(&self) -> Result<Endpoints, AppError> {
        if let Some(known) = self.endpoints.lock().expect("endpoints").clone() {
            return Ok(known);
        }
        let issuer = self.issuer();
        let request =
            HttpRequest::get(wire::discovery_url(&issuer)).header("Accept", "application/json");
        let response = super::http_client().send(request).await?;
        if !response.ok() {
            return Err(failed(&response, "configuration request"));
        }
        let found = wire::parse_discovery(&response.body, &issuer)?;
        *self.endpoints.lock().expect("endpoints") = Some(found.clone());
        Ok(found)
    }

    /// Starts a browser step: a fresh state and PKCE pair, and the
    /// authorization URL carrying them.
    pub async fn launch(&self) -> Result<Launch, AppError> {
        let endpoints = self.endpoints().await?;
        let state = pkce::state()?;
        let pkce = Pkce::generate()?;
        let redirect_uri = self.redirect_uri().to_owned();
        let mut url = url::Url::parse(&endpoints.authorize).map_err(|error| {
            AppError::new("discovery", "The sign-in page's address is not a URL")
                .detail(error.to_string())
        })?;
        {
            let mut query = url.query_pairs_mut();
            query
                .append_pair("response_type", "code")
                .append_pair("client_id", &self.client.client_id)
                .append_pair("redirect_uri", &redirect_uri)
                .append_pair("scope", &self.scopes())
                .append_pair("state", state.expose())
                .append_pair("code_challenge", &pkce.challenge)
                .append_pair("code_challenge_method", "S256");
            if self.id == ProviderId::Google {
                // Google sends a refresh token only to offline requests.
                query.append_pair("access_type", "offline");
            }
        }
        let callback_scheme = url::Url::parse(&redirect_uri)
            .map(|u| u.scheme().to_owned())
            .unwrap_or_else(|_| super::CALLBACK_SCHEME.to_owned());
        Ok(Launch {
            url: url.into(),
            callback_scheme,
            state,
            pkce,
            redirect_uri,
        })
    }

    /// POSTs `pairs` (with the client's id and secret) to the token endpoint.
    async fn token_request(&self, pairs: &[(&str, &str)], now: i64) -> Result<TokenSet, AppError> {
        let endpoints = self.endpoints().await?;
        let mut all = pairs.to_vec();
        all.push(("client_id", &self.client.client_id));
        if let Some(secret) = &self.client.client_secret {
            all.push(("client_secret", secret));
        }
        let request = HttpRequest::post(&endpoints.token, wire::form(&all))
            .header("Content-Type", "application/x-www-form-urlencoded")
            .header("Accept", "application/json");
        let response = super::http_client().send(request).await?;
        if !response.ok() && response.status() != 400 {
            return Err(failed(&response, "token request"));
        }
        wire::parse_token(&response.body, self.id, now)
    }
}

impl AuthProvider for OAuthProvider {
    fn id(&self) -> ProviderId {
        self.id
    }

    fn sign_in(&self, grant: Grant, now: i64) -> AuthFut<'_, TokenSet> {
        Box::pin(async move {
            let Grant::Code { code, verifier } = grant else {
                return Err(AppError::new(
                    "unsupported",
                    "This provider signs in through its own page",
                ));
            };
            let pairs = [
                ("grant_type", "authorization_code"),
                ("code", code.expose()),
                ("redirect_uri", self.redirect_uri()),
                ("code_verifier", verifier.expose()),
            ];
            self.token_request(&pairs, now).await
        })
    }

    fn refresh<'a>(&'a self, tokens: &'a TokenSet, now: i64) -> AuthFut<'a, TokenSet> {
        Box::pin(async move {
            let refresh = tokens.refresh.as_ref().ok_or_else(|| {
                AppError::new(
                    "expired",
                    "The provider gave no refresh token; sign in again",
                )
            })?;
            let pairs = [
                ("grant_type", "refresh_token"),
                ("refresh_token", refresh.expose()),
            ];
            let mut fresh = self.token_request(&pairs, now).await?;
            // Providers that do not rotate refresh tokens leave it out.
            if fresh.refresh.is_none() {
                fresh.refresh = tokens.refresh.clone();
            }
            Ok(fresh)
        })
    }

    fn revoke<'a>(&'a self, tokens: &'a TokenSet) -> AuthFut<'a, ()> {
        Box::pin(async move {
            let request = if self.id == ProviderId::Github {
                // GitHub revokes through its API, with the client's secret.
                let Some(secret) = &self.client.client_secret else {
                    return Ok(());
                };
                let id = &self.client.client_id;
                let basic =
                    base64::engine::general_purpose::STANDARD.encode(format!("{id}:{secret}"));
                let body = serde_json::json!({ "access_token": tokens.access.expose() });
                HttpRequest::new("DELETE", format!("{GITHUB_API}/applications/{id}/token"))
                    .header("Authorization", format!("Basic {basic}"))
                    .header("Accept", "application/vnd.github+json")
                    .body(body.to_string())
            } else {
                let Some(endpoint) = self.endpoints().await?.revoke else {
                    return Ok(());
                };
                let token = tokens.refresh.as_ref().unwrap_or(&tokens.access);
                let pairs = [
                    ("token", token.expose()),
                    ("client_id", self.client.client_id.as_str()),
                ];
                HttpRequest::post(endpoint, wire::form(&pairs))
                    .header("Content-Type", "application/x-www-form-urlencoded")
            };
            let response = super::http_client().send(request).await?;
            if response.ok() {
                Ok(())
            } else {
                Err(failed(&response, "sign-out"))
            }
        })
    }

    fn current_user<'a>(&'a self, tokens: &'a TokenSet, _now: i64) -> AuthFut<'a, AuthUser> {
        Box::pin(async move {
            let Some(userinfo) = self.endpoints().await?.userinfo else {
                return tokens
                    .id_token
                    .as_ref()
                    .and_then(|jwt| wire::parse_id_token(jwt.expose()))
                    .ok_or_else(|| AppError::new("userinfo", "The provider named no user"));
            };
            let request = HttpRequest::get(userinfo)
                .header(
                    "Authorization",
                    format!("Bearer {}", tokens.access.expose()),
                )
                .header("Accept", "application/json");
            let response = super::http_client().send(request).await?;
            if !response.ok() {
                return Err(failed(&response, "user request"));
            }
            wire::parse_user(&response.body)
        })
    }
}
