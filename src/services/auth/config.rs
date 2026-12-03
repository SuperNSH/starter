use std::sync::OnceLock;

use serde::Deserialize;

use super::ProviderId;

#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
pub struct ClientConfig {
    pub client_id: String,
    #[serde(default)]
    pub client_secret: Option<String>,
    #[serde(default)]
    pub scopes: Option<Vec<String>>,
    #[serde(default)]
    pub redirect_uri: Option<String>,
    #[serde(default)]
    pub issuer: Option<String>,
    #[serde(default)]
    pub name: Option<String>,
}

#[derive(Clone, Debug, Default, PartialEq, Eq, Deserialize)]
pub struct SocialConfig {
    #[serde(default)]
    pub google: Option<ClientConfig>,
    #[serde(default)]
    pub github: Option<ClientConfig>,
    #[serde(default)]
    pub oidc: Option<ClientConfig>,
}

impl SocialConfig {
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

static PROCESS_CONFIG: OnceLock<SocialConfig> = OnceLock::new();

pub fn use_config_for_process(config: SocialConfig) {
    let _ = PROCESS_CONFIG.set(config);
}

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
