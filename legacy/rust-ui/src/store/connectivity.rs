use nsh_core::platform::NetworkKind;
use nsh_core::prelude::*;

use super::{config, tasks};
use crate::services::connectivity;

#[derive(Clone, Debug, Default, PartialEq)]
pub enum Probe {
    #[default]
    NotChecked,
    Off,
    Checking,
    Reachable(f64),
    Unreachable(String),
}

#[derive(Clone, Default, PartialEq)]
struct ProbeState(Probe, NetworkKind);

#[derive(Clone, Debug, PartialEq)]
pub struct Connectivity {
    pub online: bool,
    pub network: String,
    pub expensive: bool,
    pub constrained: bool,
    pub probe: Probe,
}

pub fn status() -> Connectivity {
    let network = network();
    let ProbeState(probe, ran_on) = global::<ProbeState>().get();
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

pub fn online() -> bool {
    status().online
}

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
