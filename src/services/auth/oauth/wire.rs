//! The OAuth 2 / OIDC wire formats, as pure functions: the discovery
//! document, the callback URL, token and user-info responses.

use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use serde::Deserialize;
use serde_json::Value;

use super::super::{AuthUser, ProviderId, SecretString, TokenSet};
use crate::error::AppError;

/// Where a provider's OAuth calls go.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Endpoints {
    /// The browser's sign-in page.
    pub authorize: String,
    /// Codes and refresh tokens are traded here.
    pub token: String,
    /// Says whom an access token belongs to.
    pub userinfo: Option<String>,
    /// RFC 7009 revocation.
    pub revoke: Option<String>,
}

/// `issuer`'s discovery document address (OIDC Discovery 4).
pub fn discovery_url(issuer: &str) -> String {
    format!(
        "{}/.well-known/openid-configuration",
        issuer.trim_end_matches('/')
    )
}

/// The endpoints of a discovery document, which must name `issuer`.
pub fn parse_discovery(body: &[u8], issuer: &str) -> Result<Endpoints, AppError> {
    #[derive(Deserialize)]
    struct Document {
        issuer: String,
        authorization_endpoint: String,
        token_endpoint: String,
        userinfo_endpoint: Option<String>,
        revocation_endpoint: Option<String>,
    }
    let doc: Document = serde_json::from_slice(body).map_err(|error| {
        AppError::new(
            "discovery",
            "The provider's configuration could not be read",
        )
        .detail(error.to_string())
    })?;
    if doc.issuer.trim_end_matches('/') != issuer.trim_end_matches('/') {
        return Err(AppError::new(
            "discovery",
            "The provider's configuration names another issuer",
        )
        .detail(doc.issuer));
    }
    Ok(Endpoints {
        authorize: doc.authorization_endpoint,
        token: doc.token_endpoint,
        userinfo: doc.userinfo_endpoint,
        revoke: doc.revocation_endpoint,
    })
}

/// A form body (`application/x-www-form-urlencoded`).
pub fn form(pairs: &[(&str, &str)]) -> Vec<u8> {
    url::form_urlencoded::Serializer::new(String::new())
        .extend_pairs(pairs)
        .finish()
        .into_bytes()
}

/// The code of the callback `url` for a request with `redirect_uri` and
/// `state`: `state_mismatch` when its state is not exactly the request's,
/// `denied` when the provider refused.
pub fn parse_callback(
    url: &str,
    redirect_uri: &str,
    state: &SecretString,
) -> Result<SecretString, AppError> {
    let invalid = || AppError::new("invalid", "The sign-in page answered with an unusable link");
    let parsed = url::Url::parse(url).map_err(|_| invalid())?;
    let expected = url::Url::parse(redirect_uri).map_err(|_| invalid())?;
    let same_target = parsed.scheme() == expected.scheme()
        && parsed.host_str() == expected.host_str()
        && parsed.path() == expected.path();
    if !same_target {
        return Err(invalid());
    }
    let param = |name: &str| {
        parsed
            .query_pairs()
            .find(|(key, _)| key == name)
            .map(|(_, value)| value.into_owned())
    };
    if param("state").as_deref() != Some(state.expose()) {
        return Err(AppError::new(
            "state_mismatch",
            "The sign-in answer does not match the request",
        ));
    }
    if let Some(error) = param("error") {
        let message = param("error_description").unwrap_or_else(|| error.clone());
        return Err(AppError::new("denied", message).detail(error));
    }
    param("code")
        .filter(|code| !code.is_empty())
        .map(SecretString::new)
        .ok_or_else(invalid)
}

/// The tokens of a token-endpoint response (RFC 6749 5.1, 5.2) at `now`.
/// Some providers (GitHub) answer an error with status 200, so the body
/// decides.
pub fn parse_token(body: &[u8], provider: ProviderId, now: i64) -> Result<TokenSet, AppError> {
    #[derive(Deserialize)]
    struct Response {
        access_token: Option<String>,
        refresh_token: Option<String>,
        id_token: Option<String>,
        expires_in: Option<i64>,
        error: Option<String>,
        error_description: Option<String>,
    }
    let response: Response = serde_json::from_slice(body).map_err(|error| {
        AppError::new("token", "The provider's answer could not be read").detail(error.to_string())
    })?;
    if let Some(error) = response.error {
        let message = response.error_description.unwrap_or_else(|| error.clone());
        let code = if error == "invalid_grant" {
            "expired"
        } else {
            "denied"
        };
        return Err(AppError::new(code, message).detail(error));
    }
    let access = response
        .access_token
        .ok_or_else(|| AppError::new("token", "The provider sent no access token"))?;
    Ok(TokenSet {
        provider,
        access: SecretString::new(access),
        refresh: response.refresh_token.map(SecretString::new),
        id_token: response.id_token.map(SecretString::new),
        expires_at: response.expires_in.map(|secs| now + secs),
    })
}

/// The user of a user-info response: OIDC's (`sub`, `email`, `name`) or
/// GitHub's (`id`, `login`, `email`, `name`).
pub fn parse_user(body: &[u8]) -> Result<AuthUser, AppError> {
    let json: Value = serde_json::from_slice(body).map_err(|error| {
        AppError::new("userinfo", "The provider's user could not be read").detail(error.to_string())
    })?;
    user_from_claims(&json).ok_or_else(|| AppError::new("userinfo", "The provider named no user"))
}

/// The user an ID token's claims name. Its signature is not checked: it
/// came straight from the token endpoint over TLS (OIDC Core 3.1.3.7).
pub fn parse_id_token(jwt: &str) -> Option<AuthUser> {
    let claims = jwt.split('.').nth(1)?;
    let bytes = URL_SAFE_NO_PAD.decode(claims.trim_end_matches('=')).ok()?;
    user_from_claims(&serde_json::from_slice(&bytes).ok()?)
}

fn user_from_claims(json: &Value) -> Option<AuthUser> {
    let text = |key: &str| match json.get(key)? {
        Value::String(s) if !s.is_empty() => Some(s.clone()),
        Value::Number(n) => Some(n.to_string()),
        _ => None,
    };
    let id = text("sub").or_else(|| text("id"))?;
    let email = text("email").unwrap_or_default();
    let display_name = text("name")
        .or_else(|| text("login"))
        .or_else(|| (!email.is_empty()).then(|| email.clone()))
        .unwrap_or_else(|| id.clone());
    Some(AuthUser {
        id: id.into(),
        email: email.into(),
        display_name: display_name.into(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    const REDIRECT: &str = "nsh-starter://auth/callback";

    // Break seen: comparing only the state's presence accepted any state.
    #[test]
    fn a_callback_with_another_state_is_refused() {
        let state = SecretString::new("expected-state");
        let code = parse_callback(
            "nsh-starter://auth/callback?code=abc&state=expected-state",
            REDIRECT,
            &state,
        )
        .unwrap();
        assert_eq!(code.expose(), "abc");
        for url in [
            "nsh-starter://auth/callback?code=abc&state=other",
            "nsh-starter://auth/callback?code=abc",
            "nsh-starter://auth/callback?code=abc&state=expected-state-and-more",
        ] {
            assert_eq!(
                parse_callback(url, REDIRECT, &state).unwrap_err().code,
                "state_mismatch",
                "{url}"
            );
        }
        assert_eq!(
            parse_callback(
                "nsh-starter://elsewhere?code=abc&state=expected-state",
                REDIRECT,
                &state
            )
            .unwrap_err()
            .code,
            "invalid"
        );
        let refused = parse_callback(
            "nsh-starter://auth/callback?error=access_denied&state=expected-state",
            REDIRECT,
            &state,
        )
        .unwrap_err();
        assert_eq!(refused.code, "denied");
    }

    #[test]
    fn token_responses_and_errors() {
        let tokens = parse_token(
            br#"{"access_token":"a","refresh_token":"r","expires_in":3600,"token_type":"Bearer"}"#,
            ProviderId::Google,
            100,
        )
        .unwrap();
        assert_eq!(tokens.access.expose(), "a");
        assert_eq!(tokens.refresh.unwrap().expose(), "r");
        assert_eq!(tokens.expires_at, Some(3700));
        let error = parse_token(
            br#"{"error":"bad_verification_code","error_description":"The code is wrong"}"#,
            ProviderId::Github,
            0,
        )
        .unwrap_err();
        assert_eq!(
            (error.code.as_ref(), error.message.as_ref()),
            ("denied", "The code is wrong")
        );
        let gone = parse_token(br#"{"error":"invalid_grant"}"#, ProviderId::Oidc, 0).unwrap_err();
        assert_eq!(gone.code, "expired");
    }

    #[test]
    fn discovery_must_name_its_issuer() {
        let doc = br#"{"issuer":"https://id.example.com/","authorization_endpoint":"https://id.example.com/auth","token_endpoint":"https://id.example.com/token","revocation_endpoint":"https://id.example.com/revoke"}"#;
        let endpoints = parse_discovery(doc, "https://id.example.com").unwrap();
        assert_eq!(endpoints.token, "https://id.example.com/token");
        assert_eq!(endpoints.userinfo, None);
        assert!(parse_discovery(doc, "https://evil.example.com").is_err());
        assert_eq!(
            discovery_url("https://id.example.com/"),
            "https://id.example.com/.well-known/openid-configuration"
        );
    }

    #[test]
    fn users_from_oidc_github_and_id_tokens() {
        let oidc = parse_user(br#"{"sub":"42","email":"a@b.c","name":"Ada"}"#).unwrap();
        assert_eq!(
            (oidc.id.as_ref(), oidc.display_name.as_ref()),
            ("42", "Ada")
        );
        let github = parse_user(br#"{"id":7,"login":"octo","email":null,"name":null}"#).unwrap();
        assert_eq!(
            (github.id.as_ref(), github.display_name.as_ref()),
            ("7", "octo")
        );
        let claims = URL_SAFE_NO_PAD.encode(br#"{"sub":"9","email":"x@y.z"}"#);
        let user = parse_id_token(&format!("h.{claims}.s")).unwrap();
        assert_eq!(user.email, "x@y.z");
        assert!(parse_id_token("not-a-jwt").is_none());
    }
}
