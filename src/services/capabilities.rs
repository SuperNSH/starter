//! The capability registry: what `nsh.json` declares, read at compile
//! time, so the diagnostics page and guards reflect the real declaration
//! instead of a hand-copied list.

use std::sync::LazyLock;

use nsh_core::element::SharedString;

/// The capability keys NSH 0.7.1 knows, in the order of the runtime's
/// own list (`KNOWN` in `nsh-core/src/access.rs`). Since 0.5.0 an unknown
/// key is only a build warning, so this list is checked against the source.
pub const KNOWN_CAPABILITIES: &[&str] = &[
    "windows",
    "network",
    "webview",
    "statusBar",
    "clipboard",
    "picker",
    "share",
    "speech",
    "notifications",
    "audio",
    "application",
    "homeDir",
    "openUrl",
    "process",
    "fs",
    "host",
];

/// One capability of the app's declaration.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Capability {
    /// The key in `nsh.json` (`"network"`).
    pub name: SharedString,
    /// Whether `nsh.json` declares it. A host app may still grant less.
    pub declared: bool,
    pub supported: bool,
    pub enabled: bool,
    pub degraded: bool,
    pub reason: Option<&'static str>,
}

fn allowed(name: &str, access: &nsh_core::access::Access) -> Option<bool> {
    let all = |f: fn(&nsh_core::access::Capabilities) -> bool| {
        f(&access.declared) && access.granted.as_ref().is_none_or(f)
    };
    Some(match name {
        "windows" => all(|c| c.windows.is_some()),
        "network" => all(|c| {
            !c.network.hosts.is_empty()
                || !c.network.http.is_empty()
                || !c.network.sockets.is_empty()
        }),
        "webview" => access.allows_webviews(),
        "statusBar" => access.allows_status_bar(),
        "clipboard" => access.allows_clipboard(),
        "picker" => access.allows_picker(),
        "share" => access.allows_share(),
        "speech" => access.allows_speech(),
        "notifications" => access.allows_notifications(),
        "audio" => access.allows_audio(),
        "application" => access.allows_application(),
        "homeDir" => access.allows_home_dir(),
        "openUrl" => all(|c| c.open_url.is_some()),
        "process" => all(|c| !c.process.execute.is_empty() || c.process.exit),
        "host" => all(|c| !c.host.is_empty()),
        _ => return None,
    })
}

fn entry(name: SharedString, known: bool) -> Capability {
    let declared = declared(&name);
    let runtime = nsh_core::element::access().and_then(|access| allowed(&name, &access));
    let enabled = declared && runtime.unwrap_or(true);
    let degraded = declared && !enabled;
    let reason = if degraded {
        Some("diagnostics.capabilities.reason_not_granted")
    } else if !known {
        Some("diagnostics.capabilities.reason_unknown")
    } else if !declared {
        Some("diagnostics.capabilities.reason_not_declared")
    } else {
        None
    };
    Capability {
        name,
        declared,
        supported: known,
        enabled,
        degraded,
        reason,
    }
}

/// The app's `nsh.json`, read at compile time.
static MANIFEST: LazyLock<Option<serde_json::Value>> =
    LazyLock::new(|| serde_json::from_str(include_str!("../../nsh.json")).ok());

/// The declared capabilities: every object under `nsh.json`
/// `"capabilities"`, known keys first, extras after.
pub fn registry() -> Vec<Capability> {
    let mut registry: Vec<Capability> = KNOWN_CAPABILITIES
        .iter()
        .map(|name| entry((*name).into(), true))
        .collect();
    if let Some(extras) = MANIFEST
        .as_ref()
        .and_then(|json| json.get("capabilities"))
        .and_then(serde_json::Value::as_object)
    {
        for name in extras.keys() {
            if !KNOWN_CAPABILITIES.contains(&name.as_str()) {
                registry.push(entry(name.clone().into(), false));
            }
        }
    }
    registry
}

/// Whether the manifest declares `name` (the key being present counts;
/// what it grants is the platform's reading).
pub fn declared(name: &str) -> bool {
    MANIFEST
        .as_ref()
        .and_then(|json| json.get("capabilities"))
        .and_then(serde_json::Value::as_object)
        .is_some_and(|caps| caps.contains_key(name))
}

#[cfg(test)]
mod tests {
    use super::*;

    // Break seen: `registry` returned an empty vec — failed on "{known} appears once".
    #[test]
    fn every_known_key_is_listed_once() {
        let names = registry();
        for known in KNOWN_CAPABILITIES {
            assert_eq!(
                names.iter().filter(|c| c.name.as_ref() == *known).count(),
                1,
                "{known} appears once"
            );
        }
    }

    // Break seen: `declared` returned false always — failed on `assert!(declared("clipboard"))`.
    #[test]
    fn the_manifest_is_read_as_declared() {
        // Pin the current nsh.json: what the manifest declares is
        // declared, and what it has not is not.
        assert!(declared("clipboard"));
        assert!(declared("webview"));
        assert!(!declared("fs"));
    }
    // Break seen: `windows` left out of nsh.json — the desktop app ran with
    // no window, and only this test said so (headless grants everything).
    #[test]
    fn the_manifest_grants_the_window_the_desktop_app_opens() {
        assert!(declared("windows"));
    }
}
