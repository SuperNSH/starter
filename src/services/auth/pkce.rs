//! PKCE (RFC 7636, S256) and the OAuth `state`: random values from the
//! platform's generator, base64url without padding.

use base64::Engine as _;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use sha2::Digest as _;

use super::token::SecretString;
use crate::error::AppError;

/// 32 random bytes from the platform's generator.
pub fn random_bytes() -> Result<[u8; 32], AppError> {
    let mut bytes = [0u8; 32];
    getrandom::fill(&mut bytes).map_err(|error| {
        AppError::new("entropy", "No random numbers here").detail(error.to_string())
    })?;
    Ok(bytes)
}

/// `bytes` as base64url without padding.
pub fn encode(bytes: &[u8]) -> String {
    URL_SAFE_NO_PAD.encode(bytes)
}

/// A verifier, kept secret until the code exchange, and its challenge.
#[derive(Clone, Debug)]
pub struct Pkce {
    /// Sent only with the code, to the token endpoint.
    pub verifier: SecretString,
    /// Sent with the authorization request.
    pub challenge: String,
}

impl Pkce {
    /// A fresh pair: a 43-character verifier from 32 random bytes.
    pub fn generate() -> Result<Self, AppError> {
        Ok(Self::from_verifier(&encode(&random_bytes()?)))
    }

    /// The pair for a given `verifier`.
    pub fn from_verifier(verifier: &str) -> Self {
        Self {
            verifier: SecretString::new(verifier),
            challenge: challenge(verifier),
        }
    }
}

/// The S256 challenge: base64url(SHA-256(verifier)).
pub fn challenge(verifier: &str) -> String {
    encode(&sha2::Sha256::digest(verifier.as_bytes()))
}

/// A fresh `state`, matched exactly against the callback's.
pub fn state() -> Result<SecretString, AppError> {
    Ok(SecretString::new(encode(&random_bytes()?)))
}

#[cfg(test)]
mod tests {
    use super::*;

    // RFC 7636 Appendix B.
    const OCTETS: [u8; 32] = [
        116, 24, 223, 180, 151, 153, 224, 37, 79, 250, 96, 125, 216, 173, 187, 186, 22, 212, 37,
        77, 105, 214, 191, 240, 91, 88, 5, 88, 83, 132, 141, 121,
    ];
    const VERIFIER: &str = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
    const CHALLENGE: &str = "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM";

    // Break seen: the standard (padded, `+/`) alphabet failed both vectors.
    #[test]
    fn matches_the_rfc_7636_vectors() {
        assert_eq!(encode(&OCTETS), VERIFIER);
        assert_eq!(challenge(VERIFIER), CHALLENGE);
        assert_eq!(Pkce::from_verifier(VERIFIER).challenge, CHALLENGE);
    }

    #[test]
    fn fresh_values_are_43_url_safe_characters_and_differ() {
        let pair = Pkce::generate().unwrap();
        assert_eq!(pair.verifier.expose().len(), 43);
        assert!(
            pair.verifier
                .expose()
                .chars()
                .all(|c| c.is_ascii_alphanumeric() || c == '-' || c == '_')
        );
        assert_eq!(pair.challenge, challenge(pair.verifier.expose()));
        assert_ne!(state().unwrap(), state().unwrap());
    }
}
