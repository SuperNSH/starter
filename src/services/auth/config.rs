//! Which social providers the app offers: `providers.json` next to this
//! file, read at compile time. Each provider is `null` (its button says
//! "not configured") or its OAuth client:
//!
//! ```json
//! {
//!   "google": { "client_id": "….apps.googleusercontent.com" },
//!   "github": { "client_id": "…", "client_secret": "…", "scopes": ["read:user", "user:email"] },
//!   "oidc": { "issuer": "https://id.example.com", "client_id": "…", "name": "Example ID" }
//! }
//! ```
//!
//! Register `nsh-starter://auth/callback` (or `redirect_uri`) with each, and
//! add each provider's hosts to `nsh.json` `capabilities.network.hosts`.

use std::sync::OnceLock;

use serde::Deserialize;

use super::ProviderId;

/// The OAuth client of one provider.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
pub struct ClientConfig {
    /// The client id the provider issued.
    pub client_id: String,
    /// Only for providers that require one of a native app (GitHub's OAuth
    /// apps); it ships inside the app, so it is no real secret.
    #[serde(default)]
    pub client_secret: Option<String>,
    /// Scopes in place of the preset's.
    #[serde(default)]
    pub scopes: Option<Vec<String>>,
    /// A redirect URI in place of [`super::REDIRECT_URI`]; its scheme must be
    /// one the app claims.
    #[serde(default)]
    pub redirect_uri: Option<String>,
    /// The issuer (OIDC only; Google's is fixed).
    #[serde(default)]
    pub issuer: Option<String>,
    /// What the button calls an OIDC issuer.
    #[serde(default)]
    pub name: Option<String>,
}

/// Every provider's client, `None` where not configured.
#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
pub struct SocialConfig {
    /// Google.
    #[serde(default)]
    pub google: Option<ClientConfig>,
    /// GitHub.
    #[serde(default)]
    pub github: Option<ClientConfig>,
    /// A generic OpenID Connect issuer.
    #[serde(default)]
    pub oidc: Option<ClientConfig>,
}

impl SocialConfig {
    /// `id`'s client, `None` when it is not configured (an empty client id
    /// counts as none, as does an OIDC client without an issuer).
    pub fn client(&self, id: ProviderId) -> Option<&ClientConfig> {
        let client = match id {
            ProviderId::Email => None,
            ProviderId::Google => self.google.as_ref(),
            ProviderId::Github => self.github.as_ref(),
            ProviderId::Oidc => self.oidc.as_ref().filter(|c| c.issuer.is_some()),
        };
        client.filter(|c| !c.client_id.trim().is_empty())
    }
}

/// A configuration every engine in this process uses instead of the file's:
/// tests configure providers that talk to a fake endpoint.
static PROCESS_CONFIG: OnceLock<SocialConfig> = OnceLock::new();

/// Uses `config` for this process (first call wins).
pub fn use_config_for_process(config: SocialConfig) {
    let _ = PROCESS_CONFIG.set(config);
}

/// The configuration in force.
pub fn get() -> &'static SocialConfig {
    static FILE: OnceLock<SocialConfig> = OnceLock::new();
    PROCESS_CONFIG.get().unwrap_or_else(|| {
        FILE.get_or_init(|| {
            serde_json::from_str(include_str!("providers.json")).unwrap_or_default()
        })
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    // Break seen: `client` ignoring an empty id offered an unusable button.
    #[test]
    fn nothing_is_configured_by_default_and_blanks_do_not_count() {
        let shipped: SocialConfig = serde_json::from_str(include_str!("providers.json")).unwrap();
        for id in ProviderId::SOCIAL {
            assert_eq!(shipped.client(id), None, "{id:?}");
        }
        let config: SocialConfig = serde_json::from_str(
            r#"{"google": {"client_id": " "}, "github": {"client_id": "abc"}, "oidc": {"client_id": "x"}}"#,
        )
        .unwrap();
        assert_eq!(config.client(ProviderId::Google), None);
        assert_eq!(config.client(ProviderId::Github).unwrap().client_id, "abc");
        assert_eq!(config.client(ProviderId::Oidc), None);
    }
}
