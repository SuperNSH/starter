
use std::sync::atomic::{AtomicBool, Ordering};

#[cfg(target_os = "macos")]
mod macos;

#[cfg(target_os = "macos")]
pub use macos::register as register_macos;

pub const BRIDGE: &str = "starter.menubar_chart";

#[cfg(any(target_os = "macos", test))]
pub(crate) const SAMPLES: usize = 12;

static SHOWN: AtomicBool = AtomicBool::new(false);

pub fn shown() -> bool {
    SHOWN.load(Ordering::Relaxed)
}

pub fn available() -> bool {
    cfg!(target_os = "macos") && nsh_core::prelude::os() == nsh_core::platform::Os::MacOs
}

#[cfg(any(target_os = "macos", test))]
pub(crate) fn sparkline(samples: &[f32]) -> String {
    const BARS: [char; 8] = ['▁', '▂', '▃', '▄', '▅', '▆', '▇', '█'];
    samples
        .iter()
        .map(|s| {
            let level = (s.clamp(0.0, 100.0) / 100.0 * (BARS.len() - 1) as f32).round();
            BARS[level as usize]
        })
        .collect()
}

#[cfg(any(target_os = "macos", test))]
pub(crate) fn title(samples: &[f32]) -> String {
    match samples.last() {
        Some(now) => format!("{} {:.0}%", sparkline(samples), now),
        None => "CPU –".to_owned(),
    }
}
