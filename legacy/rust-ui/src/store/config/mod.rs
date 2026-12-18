pub mod validation;

use serde::{Deserialize, Serialize};
use serde_json::Value;

use crate::error::AppError;
use crate::services::telemetry::{self, TelemetryMode};
use crate::store::event_bus;

pub const CONFIG_KEY: &str = "app.config";

pub const QUARANTINE_KEY: &str = "app.config.quarantine";

pub const FIRST_RUN_KEY: &str = "app.first_run_done";

pub const SCHEMA_VERSION: u32 = 2;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(default)]
#[non_exhaustive]
pub struct AppConfig {
    pub schema_version: u32,
    pub display_name: String,
    pub theme: String,
    pub palette: String,
    pub remember_session: bool,
    pub tutorial_dismissed: bool,
    pub telemetry_mode: TelemetryMode,
    pub telemetry_endpoint: String,
    pub crash_report_endpoint: String,
    pub connectivity_probe_url: String,
    pub locale: String,
    pub last_route: String,
    pub sidebar_collapsed: bool,
    pub interface_style: String,
}

impl Default for AppConfig {
    fn default() -> Self {
        Self::new()
    }
}

impl AppConfig {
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
            interface_style: "system".to_owned(),
        }
    }
}

pub fn load() -> AppConfig {
    let Some(raw) = nsh_core::storage::Storage::get_item(CONFIG_KEY) else {
        return applied(AppConfig::new());
    };
    match migrate(&raw) {
        Ok(config) => {
            if stored_version(&raw) != Some(u64::from(SCHEMA_VERSION)) {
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

pub fn peek() -> AppConfig {
    let config = nsh_core::storage::Storage::get_item(CONFIG_KEY)
        .and_then(|raw| migrate(&raw).ok())
        .unwrap_or_default();
    applied(config)
}

pub fn unreadable() -> bool {
    nsh_core::storage::Storage::get_item(CONFIG_KEY).is_some_and(|raw| migrate(&raw).is_err())
}

fn applied(config: AppConfig) -> AppConfig {
    telemetry::configure(config.telemetry_mode, &config.telemetry_endpoint);
    config
}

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

fn stored_version(raw: &str) -> Option<u64> {
    serde_json::from_str::<Value>(raw)
        .ok()
        .and_then(|value| value.get("schema_version").and_then(Value::as_u64))
}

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

pub fn quarantined() -> Option<String> {
    let kept = nsh_core::storage::Storage::get_item(QUARANTINE_KEY)?;
    let value: Value = serde_json::from_str(&kept).ok()?;
    Some(value.get("reason")?.as_str()?.to_owned())
}

pub fn reset_first_run() {
    nsh_core::storage::Storage::remove_item(FIRST_RUN_KEY);
    event_bus::publish(event_bus::TOPIC_FIRST_RUN, "reset");
}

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
        _ => {
            let v0 = serde_json::from_value::<ConfigV0>(value).map_err(|e| {
                AppError::new("invalid", "The config has no known shape").detail(e.to_string())
            })?;
            Ok(AppConfig {
                display_name: v0.name,
                theme: if v0.dark { "dark" } else { "system" }.to_owned(),
                ..AppConfig::new()
            })
        }
    }
}

#[derive(Deserialize)]
struct ConfigV0 {
    name: String,
    dark: bool,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn schema_one_telemetry_never_becomes_remote() {
        let on = migrate(r#"{"schema_version":1,"telemetry_enabled":true,"display_name":"A"}"#);
        assert_eq!(on.unwrap().telemetry_mode, TelemetryMode::Local);
        let off = migrate(r#"{"schema_version":1,"telemetry_enabled":false}"#).unwrap();
        assert_eq!(off.telemetry_mode, TelemetryMode::Off);
        assert_eq!(off.schema_version, SCHEMA_VERSION);
        assert_eq!(AppConfig::new().telemetry_mode, TelemetryMode::Off);
    }

    #[test]
    fn a_partial_document_reads_real_defaults() {
        let partial = migrate(r#"{"schema_version":2,"display_name":"P"}"#).unwrap();
        assert_eq!(partial.theme, "system");
        assert_eq!(partial.palette, "default");
        assert_eq!(partial.interface_style, "system");
        assert_eq!(partial.telemetry_mode, TelemetryMode::Off);
    }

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
