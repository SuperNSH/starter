//! Whether the app can reach the network: the platform's reactive report
//! (`network()`), and an optional probe of the config's
//! `connectivity_probe_url` through the HTTP seam (off while it is empty).
//! Anything that waits on the network reads [`status`] or [`online`].

use nsh_core::platform::NetworkKind;
use nsh_core::prelude::*;

use super::{config, tasks};
use crate::services::connectivity;

/// What the last probe found.
#[derive(Clone, Debug, Default, PartialEq)]
pub enum Probe {
    /// Not run yet (or run on a network that has changed since).
    #[default]
    NotChecked,
    /// No probe URL is configured.
    Off,
    Checking,
    /// Answered in this many milliseconds.
    Reachable(f64),
    Unreachable(String),
}

/// The probe's state, and the network it ran on.
#[derive(Clone, Default, PartialEq)]
struct ProbeState(Probe, NetworkKind);

/// The connection as the app sees it now.
#[derive(Clone, Debug, PartialEq)]
pub struct Connectivity {
    /// The platform reports a route and the probe (if run) reached its URL.
    pub online: bool,
    /// The platform's link: `"Wifi"`, `"Cellular"`, `"None"`, `"Unknown"`.
    pub network: String,
    pub expensive: bool,
    pub constrained: bool,
    pub probe: Probe,
}

/// The connection now. Tracked: it follows the platform's report and the
/// probe.
pub fn status() -> Connectivity {
    let network = network();
    let ProbeState(probe, ran_on) = global::<ProbeState>().get();
    // A probe from another network says nothing about this one.
    let probe = if ran_on == network.kind || matches!(probe, Probe::Off) {
        probe
    } else {
        Probe::NotChecked
    };
    Connectivity {
        online: network.online() && !matches!(probe, Probe::Unreachable(_)),
        network: format!("{:?}", network.kind),
        expensive: network.expensive,
        constrained: network.constrained,
        probe,
    }
}

/// Whether the app is online. Tracked.
pub fn online() -> bool {
    status().online
}

/// Probes the configured URL ("Check connectivity").
pub fn check() {
    let url = config::load().connectivity_probe_url;
    let kind = untracked(network).kind;
    let set = move |probe: Probe| global::<ProbeState>().set(ProbeState(probe, kind));
    if url.is_empty() {
        set(Probe::Off);
        return;
    }
    set(Probe::Checking);
    tasks::spawn_task("connectivity-check", async move {
        set(match connectivity::probe(&url).await {
            Ok(ms) => Probe::Reachable(ms),
            Err(error) => Probe::Unreachable(error.to_string()),
        });
    });
}
