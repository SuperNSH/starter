//! The machine's CPU, memory and network load, sampled on a thread of
//! their own and averaged per half second.

#[cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))]
use std::sync::{
    Arc, Mutex,
    atomic::{AtomicBool, Ordering},
};
#[cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))]
use std::time::{Duration, Instant};

use nsh_core::prelude::*;

/// Half a second of the machine's load.
#[derive(Clone, Copy, Debug, Default, PartialEq, JsObject)]
pub struct Sample {
    /// The CPU's busy share, from 0 to 100.
    pub cpu: f64,
    /// The memory in use, from 0 to 100.
    pub memory: f64,
    /// Bytes received per second, in kilobytes.
    pub down: f64,
    /// Bytes sent per second, in kilobytes.
    pub up: f64,
}

/// Whether the load is read live on this platform.
pub(crate) const SUPPORTED: bool = cfg!(any(
    target_os = "macos",
    target_os = "windows",
    target_os = "linux"
));

/// Why the load is not live here.
pub(crate) fn why_not() -> &'static str {
    if cfg!(target_arch = "wasm32") {
        "A web page cannot read the machine's CPU, memory or network load"
    } else if cfg!(any(target_os = "ios", target_os = "android")) {
        "iOS and Android give apps no system-wide CPU or network load"
    } else {
        "This platform has no metrics source"
    }
}

/// The mean of each series in `samples`; none when there are none.
#[cfg(any(
    any(target_os = "macos", target_os = "windows", target_os = "linux"),
    test
))]
pub(crate) fn average(samples: &[Sample]) -> Option<Sample> {
    if samples.is_empty() {
        return None;
    }
    let n = samples.len() as f64;
    let mean = |pick: fn(&Sample) -> f64| samples.iter().map(pick).sum::<f64>() / n;
    Some(Sample {
        cpu: mean(|s| s.cpu),
        memory: mean(|s| s.memory),
        down: mean(|s| s.down),
        up: mean(|s| s.up),
    })
}

/// A byte count over `seconds`, in kilobytes per second.
#[cfg(any(
    any(target_os = "macos", target_os = "windows", target_os = "linux"),
    test
))]
pub(crate) fn rate(bytes: u64, seconds: f64) -> f64 {
    if seconds <= 0.0 {
        0.0
    } else {
        bytes as f64 / 1000.0 / seconds
    }
}

/// `used` of `total`, from 0 to 100.
#[cfg(any(
    any(target_os = "macos", target_os = "windows", target_os = "linux"),
    test
))]
pub(crate) fn percent(used: u64, total: u64) -> f64 {
    if total == 0 {
        0.0
    } else {
        used as f64 * 100.0 / total as f64
    }
}

/// Reads the machine every half second on a thread of its own; `take`
/// hands over the samples since the last take, averaged.
#[cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))]
pub(crate) struct Sampler {
    waiting: Arc<Mutex<Vec<Sample>>>,
    stop: Arc<AtomicBool>,
}

/// No sampler where the load is not read.
#[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
pub(crate) struct Sampler;

#[cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))]
const INTERVAL: Duration = Duration::from_millis(500);

#[cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))]
const KEEP: usize = 120;

impl Sampler {
    /// Starts the thread; none when it cannot be started (or here).
    pub(crate) fn start() -> Option<Sampler> {
        #[cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))]
        {
            let waiting = Arc::new(Mutex::new(Vec::new()));
            let stop = Arc::new(AtomicBool::new(false));
            let (out, stopped) = (waiting.clone(), stop.clone());
            std::thread::Builder::new()
                .name("metrics".into())
                .spawn(move || sample_until(&out, &stopped))
                .ok()?;
            Some(Sampler { waiting, stop })
        }
        #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
        {
            None
        }
    }

    /// The samples since the last take, averaged; none when there were none.
    pub(crate) fn take(&self) -> Option<Sample> {
        #[cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))]
        {
            let samples = std::mem::take(&mut *self.waiting.lock().ok()?);
            average(&samples)
        }
        #[cfg(not(any(target_os = "macos", target_os = "windows", target_os = "linux")))]
        {
            None
        }
    }
}

#[cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))]
impl Drop for Sampler {
    fn drop(&mut self) {
        self.stop.store(true, Ordering::Relaxed);
    }
}

#[cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))]
fn sample_until(out: &Mutex<Vec<Sample>>, stop: &AtomicBool) {
    use sysinfo::{Networks, System};
    let Ok(mut system) = System::new() else {
        return;
    };
    let mut networks = Networks::new_with_refreshed_list().ok();
    system.refresh_cpu_usage();
    let mut last = Instant::now();
    while !stop.load(Ordering::Relaxed) {
        std::thread::sleep(INTERVAL);
        system.refresh_cpu_usage();
        system.refresh_memory();
        if let Some(networks) = &mut networks {
            networks.refresh(true);
        }
        let seconds = last.elapsed().as_secs_f64();
        last = Instant::now();
        let (down, up) = networks
            .iter()
            .flat_map(|networks| networks.values())
            .fold((0, 0), |(down, up), data| {
                (down + data.received(), up + data.transmitted())
            });
        let sample = Sample {
            cpu: f64::from(system.global_cpu_usage()),
            memory: percent(system.used_memory(), system.total_memory()),
            down: rate(down, seconds),
            up: rate(up, seconds),
        };
        let Ok(mut waiting) = out.lock() else {
            return;
        };
        waiting.push(sample);
        if waiting.len() > KEEP {
            waiting.remove(0);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_average_is_the_mean_of_each_series() {
        let a = Sample {
            cpu: 10.0,
            memory: 40.0,
            down: 100.0,
            up: 0.0,
        };
        let b = Sample {
            cpu: 30.0,
            memory: 60.0,
            down: 300.0,
            up: 20.0,
        };
        assert_eq!(
            average(&[a, b]),
            Some(Sample {
                cpu: 20.0,
                memory: 50.0,
                down: 200.0,
                up: 10.0,
            })
        );
        assert_eq!(average(&[a]), Some(a));
        assert_eq!(average(&[]), None);
    }

    #[test]
    fn rates_and_percentages_guard_against_nothing() {
        assert_eq!(rate(250_000, 0.5), 500.0);
        assert_eq!(rate(1_000, 0.0), 0.0);
        assert_eq!(percent(4, 16), 25.0);
        assert_eq!(percent(4, 0), 0.0);
    }

    #[cfg(any(target_os = "macos", target_os = "windows", target_os = "linux"))]
    #[test]
    fn the_sampler_reads_the_machine_off_the_callers_thread() {
        let sampler = Sampler::start().expect("a desktop starts the sampler");
        let deadline = Instant::now() + Duration::from_secs(5);
        let sample = loop {
            if let Some(sample) = sampler.take() {
                break sample;
            }
            assert!(Instant::now() < deadline, "no sample within 5 s");
            std::thread::sleep(Duration::from_millis(50));
        };
        assert!((0.0..=100.0).contains(&sample.cpu), "{sample:?}");
        assert!(sample.memory > 0.0 && sample.memory <= 100.0, "{sample:?}");
        assert!(sample.down >= 0.0 && sample.up >= 0.0, "{sample:?}");
    }
}
