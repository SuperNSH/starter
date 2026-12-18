//! The machine's CPU tick counters, through Mach's `host_statistics`:
//! what the notch floater and the menu bar chart sample every second.

unsafe extern "C" {
    fn mach_host_self() -> u32;
    fn host_statistics(host: u32, flavor: i32, info: *mut u32, count: *mut u32) -> i32;
}

/// `(busy, total)` CPU ticks since boot: user + system + nice, and those
/// plus idle; none when the host refuses.
pub(super) fn cpu_ticks() -> Option<(u64, u64)> {
    thread_local! {
        static HOST: u32 = unsafe { mach_host_self() };
    }
    let mut ticks = [0_u32; 4];
    let mut count = 4_u32;
    // SAFETY: Mach's documented call; HOST_CPU_LOAD_INFO (3) fills four
    // u32s, as `count` says on the way in.
    let status =
        HOST.with(|host| unsafe { host_statistics(*host, 3, ticks.as_mut_ptr(), &mut count) });
    if status != 0 {
        return None;
    }
    let [user, system, idle, nice] = ticks.map(u64::from);
    Some((user + system + nice, user + system + nice + idle))
}
