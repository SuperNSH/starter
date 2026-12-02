//! The app's typed config in `nsh_core::storage::Storage`, versioned with
//! migrations: one JSON document under one key, loaded once per read,
//! migrated forward on load, saved whole. A document this build cannot
//! read (unparsable, or from a newer schema) is set aside under
//! [`QUARANTINE_KEY`] and the defaults run instead; it is never rewritten.
//!
//! Schema history:
//! - 0: `{ "name", "dark" }` (the bootstrap build).
//! - 1: `telemetry_enabled: bool`, on by default without asking.
//! - 2: `telemetry_mode` (off, local, remote), off until the user chooses,
//!   and the collector, crash-report and probe endpoints. A schema-1
//!   `true` becomes `local` (what it did: keep in memory, send nothing),
//!   `false` becomes `off`; nothing migrates to `remote`, which needs
//!   the user's own choice.

pub mod validation;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::error::AppError;
use crate::services::telemetry::{self, TelemetryMode};
use crate::store::event_bus;

/// The storage key the config document lives under.
pub const CONFIG_KEY: &str = "app.config";

/// Where an unreadable document is set aside: `{ "reason", "document" }`.
pub const QUARANTINE_KEY: &str = "app.config.quarantine";

/// The storage key marking the first-run flow done (the shell's
/// `first_run` reads it); Diagnostics' "Reset first-run" removes it.
pub const FIRST_RUN_KEY: &str = "app.first_run_done";

/// The schema version this app writes.
pub const SCHEMA_VERSION: u32 = 2;

/// The app's user-set config. `#[non_exhaustive]`: build with
/// [`AppConfig::new`] (also its `Default`, so a stored document missing a
/// field reads that field's real default) and assign, so a field can join
/// without breaking callers.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(default)]
#[non_exhaustive]
pub struct AppConfig {
    /// The schema the document was written with (`SCHEMA_VERSION` here).
    pub schema_version: u32,
    /// What the user is called (the first-run flow asks once).
    pub display_name: String,
    /// Which appearance to follow: `"system"`, `"light"` or `"dark"`.
    pub theme: String,
    /// Which palette draws the app (`store::appearance::PALETTES` keys);
    /// empty in a document saved before palettes, read as the default.
    pub palette: String,
    /// Whether a session token waits in the secret store, so launch only
    /// asks the store when one does.
    pub remember_session: bool,
    /// Whether the tutorial page's tour was dismissed for good.
    pub tutorial_dismissed: bool,
    /// What telemetry the user consented to; Off until they choose.
    pub telemetry_mode: TelemetryMode,
    /// The OTLP/HTTP collector Remote telemetry sends to (`http://host:4318`).
    pub telemetry_endpoint: String,
    /// Where crash reports are uploaded; empty keeps them on the device.
    pub crash_report_endpoint: String,
    /// The URL the connectivity check asks; empty turns the probe off.
    pub connectivity_probe_url: String,
    /// The UI language the user picked (`store::locale::CHOICES` codes);
    /// empty follows the app's default.
    pub locale: String,
    pub last_route: String,
    pub sidebar_collapsed: bool,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self::new()
    }
}

impl AppConfig {
    /// The config a fresh app runs with.
    pub fn new() -> Self {
        Self {
            schema_version: SCHEMA_VERSION,
            display_name: String::new(),
            theme: "system".to_owned(),
            palette: "default".to_owned(),
            remember_session: false,
            tutorial_dismissed: false,
            telemetry_mode: TelemetryMode::Off,
            telemetry_endpoint: String::new(),
            crash_report_endpoint: String::new(),
            connectivity_probe_url: String::new(),
            locale: String::new(),
            last_route: String::new(),
            sidebar_collapsed: false,
        }
    }
}

/// The config as the app runs with now: stored, or [`AppConfig::new`]
/// when nothing (or something unreadable) is stored. A document older
/// than [`SCHEMA_VERSION`] is migrated and saved back, so the stored form
/// converges on the current one; an unreadable one is quarantined.
pub fn load() -> AppConfig {
    let Some(raw) = nsh_core::storage::Storage::get_item(CONFIG_KEY) else {
        return applied(AppConfig::new());
    };
    match migrate(&raw) {
        Ok(config) => {
            if stored_version(&raw) != Some(u64::from(SCHEMA_VERSION)) {
                // Converge: the next read sees the current schema.
                let _ = save(&config);
            }
            applied(config)
        }
        Err(error) => {
            quarantine(&raw, &error);
            applied(AppConfig::new())
        }
    }
}

/// The stored config read without saving a migration back: for a read at
/// launch, which must leave the converging save to the first real load.
pub fn peek() -> AppConfig {
    let config = nsh_core::storage::Storage::get_item(CONFIG_KEY)
        .and_then(|raw| migrate(&raw).ok())
        .unwrap_or_default();
    applied(config)
}

/// Whether a stored document exists that cannot be read (a newer schema,
/// say): a background save would overwrite what the quarantine keeps.
pub fn unreadable() -> bool {
    nsh_core::storage::Storage::get_item(CONFIG_KEY).is_some_and(|raw| migrate(&raw).is_err())
}

/// Every read hands the telemetry gate the stored consent, so the gate
/// follows the config from the launch's first read on.
fn applied(config: AppConfig) -> AppConfig {
    telemetry::configure(config.telemetry_mode, &config.telemetry_endpoint);
    config
}

/// Saves `config` whole. Announces `app.config` on the bus when it lands.
pub fn save(config: &AppConfig) -> Result<(), AppError> {
    let mut current = config.clone();
    current.schema_version = SCHEMA_VERSION;
    let json = serde_json::to_string(&current).map_err(|e| {
        AppError::new("internal", "The config could not be encoded").detail(e.to_string())
    })?;
    nsh_core::storage::Storage::set_item(CONFIG_KEY, json)?;
    applied(current);
    event_bus::publish(event_bus::TOPIC_CONFIG_SAVED, CONFIG_KEY);
    Ok(())
}

/// The version a stored document says it has.
fn stored_version(raw: &str) -> Option<u64> {
    serde_json::from_str::<Value>(raw)
        .ok()
        .and_then(|value| value.get("schema_version").and_then(Value::as_u64))
}

/// Sets `raw` aside with why it could not be read, and logs it.
fn quarantine(raw: &str, error: &AppError) {
    let reason = error
        .detail
        .as_ref()
        .map_or_else(|| error.message.to_string(), ToString::to_string);
    let kept = serde_json::json!({ "reason": reason, "document": raw }).to_string();
    let already = nsh_core::storage::Storage::get_item(QUARANTINE_KEY).as_deref() == Some(&kept);
    if !already {
        crate::services::logging::log_error(&format!("config quarantined: {reason}"));
        let _ = nsh_core::storage::Storage::set_item(QUARANTINE_KEY, kept);
    }
}

/// The quarantined document's reason, when one was set aside.
pub fn quarantined() -> Option<String> {
    let kept = nsh_core::storage::Storage::get_item(QUARANTINE_KEY)?;
    let value: Value = serde_json::from_str(&kept).ok()?;
    Some(value.get("reason")?.as_str()?.to_owned())
}

/// Forgets that the first-run flow ran: the next launch shows it again.
pub fn reset_first_run() {
    nsh_core::storage::Storage::remove_item(FIRST_RUN_KEY);
    event_bus::publish(event_bus::TOPIC_FIRST_RUN, "reset");
}

/// Parses the stored document at any schema version this app ever wrote,
/// migrated forward to `SCHEMA_VERSION`. A newer schema is an error: its
/// fields would be lost on the next save.
pub fn migrate(raw: &str) -> Result<AppConfig, AppError> {
    let value: Value = serde_json::from_str(raw)
        .map_err(|e| AppError::new("invalid", "The config is not JSON").detail(e.to_string()))?;
    let fit = |e: serde_json::Error| {
        AppError::new("invalid", "The config's fields do not fit").detail(e.to_string())
    };
    match value.get("schema_version").and_then(Value::as_u64) {
        Some(version) if version > u64::from(SCHEMA_VERSION) => {
            Err(
                AppError::new("invalid", "The config is from a newer build").detail(format!(
                    "schema {version} is newer than this build's {SCHEMA_VERSION}"
                )),
            )
        }
        Some(2) => serde_json::from_value(value).map_err(fit),
        Some(1) => {
            let enabled = value
                .get("telemetry_enabled")
                .and_then(Value::as_bool)
                .unwrap_or(false);
            let mut config: AppConfig = serde_json::from_value(value).map_err(fit)?;
            config.schema_version = SCHEMA_VERSION;
            config.telemetry_mode = if enabled {
                TelemetryMode::Local
            } else {
                TelemetryMode::Off
            };
            Ok(config)
        }
        // Schema 0 (the bootstrap build) stored `{ "name", "dark" }`; no
        // version field at all is a schema-0 document too.
        _ => {
            let v0 = serde_json::from_value::<ConfigV0>(value).map_err(|e| {
                AppError::new("invalid", "The config has no known shape").detail(e.to_string())
            })?;
            Ok(AppConfig {
                display_name: v0.name,
                theme: if v0.dark { "dark" } else { "system" }.to_owned(),
                // Schema 0 asked nothing about telemetry: no consent.
                ..AppConfig::new()
            })
        }
    }
}

/// The schema-0 document.
#[derive(Deserialize)]
struct ConfigV0 {
    name: String,
    dark: bool,
}

#[cfg(test)]
mod tests {
    use super::*;

    // Break seen: schema 1's `true` mapped to Remote — failed on the Local assertion.
    #[test]
    fn schema_one_telemetry_never_becomes_remote() {
        let on = migrate(r#"{"schema_version":1,"telemetry_enabled":true,"display_name":"A"}"#);
        assert_eq!(on.unwrap().telemetry_mode, TelemetryMode::Local);
        let off = migrate(r#"{"schema_version":1,"telemetry_enabled":false}"#).unwrap();
        assert_eq!(off.telemetry_mode, TelemetryMode::Off);
        assert_eq!(off.schema_version, SCHEMA_VERSION);
        assert_eq!(AppConfig::new().telemetry_mode, TelemetryMode::Off);
    }

    // Break seen: `Default` derived (blank theme) — failed on `"system"`.
    #[test]
    fn a_partial_document_reads_real_defaults() {
        let partial = migrate(r#"{"schema_version":2,"display_name":"P"}"#).unwrap();
        assert_eq!(partial.theme, "system");
        assert_eq!(partial.palette, "default");
        assert_eq!(partial.telemetry_mode, TelemetryMode::Off);
    }

    // Break seen: the newer-schema arm removed (parsed as current) — failed on `is_err`.
    #[test]
    fn a_newer_schema_is_refused() {
        let newer = migrate(r#"{"schema_version":99,"display_name":"Z"}"#);
        assert!(newer.is_err());
        assert!(
            newer
                .unwrap_err()
                .detail
                .unwrap()
                .contains("schema 99 is newer")
        );
    }
}
