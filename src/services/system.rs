//! Whether the System page may touch the machine's battery, volume,
//! brightness and radios. Tests switch the process to the simulated source
//! so no test reads, or sets, the host's real volume.

use std::sync::atomic::{AtomicBool, Ordering};

static SIMULATED: AtomicBool = AtomicBool::new(false);

/// Keeps every System page of this process on the simulated source.
pub fn use_simulated_for_process() {
    SIMULATED.store(true, Ordering::Relaxed);
}

/// Whether [`use_simulated_for_process`] was called.
pub fn simulated_for_process() -> bool {
    SIMULATED.load(Ordering::Relaxed)
}
