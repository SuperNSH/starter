//! What a sign-in gives: a [`TokenSet`] whose values are [`SecretString`]s,
//! which never print and are wiped when dropped.

use serde::{Deserialize, Deserializer, Serialize, Serializer};
use zeroize::Zeroize;

use super::ProviderId;

/// A string that never prints (`Debug` shows `[redacted]`) and is zeroed on
/// drop. Serde writes it plainly: only the secret store ever holds that.
#[derive(Clone, Default, PartialEq, Eq)]
pub struct SecretString(String);

impl SecretString {
    /// Wraps `value`.
    pub fn new(value: impl Into<String>) -> Self {
        Self(value.into())
    }

    /// The secret itself, for the wire or the secret store only.
    pub fn expose(&self) -> &str {
        &self.0
    }
}

impl Drop for SecretString {
    fn drop(&mut self) {
        self.0.zeroize();
    }
}

impl std::fmt::Debug for SecretString {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str("SecretString([redacted])")
    }
}

impl Serialize for SecretString {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.0)
    }
}

impl<'de> Deserialize<'de> for SecretString {
    fn deserialize<D: Deserializer<'de>>(deserializer: D) -> Result<Self, D::Error> {
        String::deserialize(deserializer).map(Self)
    }
}

/// A provider's tokens. `expires_at` is the access token's end in Unix
/// seconds on the engine's clock; `None` when the provider gave none.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct TokenSet {
    /// Who issued them, so a relaunch knows whom to ask.
    pub provider: ProviderId,
    /// The bearer token for API calls.
    pub access: SecretString,
    /// Trades for a new access token, when the provider gave one.
    pub refresh: Option<SecretString>,
    /// The OpenID Connect ID token, when the provider gave one.
    #[serde(default)]
    pub id_token: Option<SecretString>,
    /// When `access` stops working.
    pub expires_at: Option<i64>,
}

impl TokenSet {
    /// Whether `access` ends within `margin` seconds of `now`.
    pub fn needs_refresh(&self, now: i64, margin: i64) -> bool {
        self.expires_at
            .is_some_and(|end| now.saturating_add(margin) >= end)
    }

    /// The set as the secret store keeps it.
    pub fn to_json(&self) -> String {
        serde_json::to_string(self).expect("a token set always serializes")
    }

    /// The set the secret store kept, `None` when it is not one.
    pub fn from_json(raw: &str) -> Option<Self> {
        serde_json::from_str(raw).ok()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn set(expires_at: Option<i64>) -> TokenSet {
        TokenSet {
            provider: ProviderId::Email,
            access: SecretString::new("access-value"),
            refresh: Some(SecretString::new("refresh-value")),
            id_token: None,
            expires_at,
        }
    }

    // Break seen: `Debug` derived on `SecretString` printed the value.
    #[test]
    fn debug_never_prints_a_token() {
        let printed = format!("{:?}", set(Some(10)));
        assert!(!printed.contains("access-value"), "{printed}");
        assert!(!printed.contains("refresh-value"), "{printed}");
        assert!(printed.contains("[redacted]"));
    }

    // Break seen: `>` in place of `>=` left a token at its end unrefreshed.
    #[test]
    fn refresh_is_due_inside_the_margin() {
        let tokens = set(Some(1_000));
        assert!(!tokens.needs_refresh(900, 60));
        assert!(tokens.needs_refresh(940, 60));
        assert!(tokens.needs_refresh(2_000, 60));
        assert!(!set(None).needs_refresh(i64::MAX - 1, 60));
    }

    #[test]
    fn the_store_round_trips_a_set() {
        let tokens = set(Some(5));
        assert_eq!(TokenSet::from_json(&tokens.to_json()), Some(tokens));
        assert_eq!(TokenSet::from_json("not json"), None);
    }
}
