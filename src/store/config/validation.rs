//! Non-fatal checks on a loaded config: the app runs with what it read,
//! and Diagnostics lists what looks wrong.

use crate::services::telemetry::TelemetryMode;
use crate::store::appearance;

use super::AppConfig;

/// The longest display name the app expects, in characters.
pub const NAME_MAX: usize = 64;

/// How much a lint matters.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Severity {
    Info,
    Warning,
    Error,
}

impl Severity {
    /// Its name, as Diagnostics shows it.
    pub fn as_str(self) -> &'static str {
        match self {
            Severity::Info => "info",
            Severity::Warning => "warning",
            Severity::Error => "error",
        }
    }
}

/// One finding about one field.
#[derive(Clone, Debug, PartialEq)]
pub struct Lint {
    pub field: &'static str,
    pub severity: Severity,
    pub message: String,
}

fn lint(field: &'static str, severity: Severity, message: impl Into<String>) -> Lint {
    Lint {
        field,
        severity,
        message: message.into(),
    }
}

/// Everything that looks wrong in `config`, in field order.
pub fn validate(config: &AppConfig) -> Vec<Lint> {
    let mut out = Vec::new();
    let name = config.display_name.trim();
    if name.is_empty() {
        out.push(lint(
            "display_name",
            Severity::Info,
            "No display name is set",
        ));
    } else if name.chars().count() > NAME_MAX {
        out.push(lint(
            "display_name",
            Severity::Warning,
            format!("The display name is longer than {NAME_MAX} characters"),
        ));
    }
    if name.chars().any(char::is_control) {
        out.push(lint(
            "display_name",
            Severity::Warning,
            "The display name holds control characters",
        ));
    }
    if !["system", "light", "dark"].contains(&config.theme.as_str()) {
        out.push(lint(
            "theme",
            Severity::Warning,
            format!("Unknown theme \"{}\"; following the system", config.theme),
        ));
    }
    if !config.palette.is_empty() && appearance::palette_of(&config.palette).is_none() {
        out.push(lint(
            "palette",
            Severity::Warning,
            format!(
                "Unknown palette \"{}\"; drawing with Default",
                config.palette
            ),
        ));
    }
    for (field, url) in [
        ("telemetry_endpoint", &config.telemetry_endpoint),
        ("crash_report_endpoint", &config.crash_report_endpoint),
        ("connectivity_probe_url", &config.connectivity_probe_url),
    ] {
        if !url.is_empty() && !(url.starts_with("http://") || url.starts_with("https://")) {
            out.push(lint(
                field,
                Severity::Error,
                format!("\"{url}\" is not an http(s) URL"),
            ));
        }
    }
    if config.telemetry_mode == TelemetryMode::Remote && config.telemetry_endpoint.is_empty() {
        out.push(lint(
            "telemetry_endpoint",
            Severity::Warning,
            "Remote telemetry has no collector endpoint; events stay queued",
        ));
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn fields(config: &AppConfig) -> Vec<&'static str> {
        validate(config).iter().map(|lint| lint.field).collect()
    }

    // Break seen: the palette check removed — failed on the "palette" field.
    #[test]
    fn flags_unknown_keys_and_bad_values() {
        let mut config = AppConfig::new();
        config.display_name = "Ada".into();
        assert!(validate(&config).is_empty(), "{:?}", validate(&config));

        config.palette = "neon".into();
        config.theme = "sepia".into();
        config.crash_report_endpoint = "ftp://x".into();
        assert_eq!(
            fields(&config),
            ["theme", "palette", "crash_report_endpoint"]
        );
        assert_eq!(validate(&config)[2].severity, Severity::Error);
    }

    // Break seen: `NAME_MAX` compared with `<` — failed on the oversized name.
    #[test]
    fn flags_empty_and_oversized_names() {
        let mut config = AppConfig::new();
        assert_eq!(validate(&config)[0].severity, Severity::Info);
        config.display_name = "x".repeat(NAME_MAX + 1);
        assert_eq!(fields(&config), ["display_name"]);
        assert_eq!(validate(&config)[0].severity, Severity::Warning);
        config.display_name = "x".repeat(NAME_MAX);
        assert!(validate(&config).is_empty());
        config.telemetry_mode = TelemetryMode::Remote;
        assert_eq!(fields(&config), ["telemetry_endpoint"]);
    }
}
