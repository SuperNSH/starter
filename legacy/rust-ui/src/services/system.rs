use std::sync::atomic::{AtomicBool, Ordering};

static SIMULATED: AtomicBool = AtomicBool::new(false);

pub fn use_simulated_for_process() {
    SIMULATED.store(true, Ordering::Relaxed);
}

pub fn simulated_for_process() -> bool {
    SIMULATED.load(Ordering::Relaxed)
}
