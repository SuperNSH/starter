//! Machine metrics with a rolling history: CPU and memory as percentages,
//! the network as KB/s down and up. On the desktops the samples are the
//! machine's (`native::system::metrics`); elsewhere, and in tests, a seeded
//! generator keeps a run reproducible, and the badge says Simulated.

use super::source::Capability;
use crate::native::system::metrics::{self as native, Sample, Sampler};

/// The samples each series keeps.
pub(crate) const HISTORY: usize = 40;

/// The metrics and their recent past, oldest first.
#[derive(Clone, Debug, PartialEq)]
pub(crate) struct Metrics {
    step: u32,
    /// Whether the samples are the machine's.
    live: bool,
    pub cpu: Vec<f64>,
    pub memory: Vec<f64>,
    pub down: Vec<f64>,
    pub up: Vec<f64>,
}

/// One number in 0..1 for `step` of `series` (mulberry32 of a mix of both).
fn noise(series: u32, step: u32) -> f64 {
    let mut t = series
        .wrapping_mul(0x9e37_79b9)
        .wrapping_add(step.wrapping_mul(0x85eb_ca6b))
        .wrapping_add(0x6d2b_79f5);
    t = (t ^ (t >> 15)).wrapping_mul(t | 1);
    t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
    (t ^ (t >> 14)) as f64 / 4_294_967_296.0
}

impl Metrics {
    /// A full history, as if the page had been watching for a while.
    pub(crate) fn new() -> Self {
        let mut m = Metrics {
            step: 0,
            live: false,
            cpu: vec![32.0],
            memory: vec![58.0],
            down: vec![240.0],
            up: vec![40.0],
        };
        while m.cpu.len() < HISTORY {
            m.step();
        }
        m
    }

    /// No history yet, filled by the machine's samples ([`Metrics::record`]).
    pub(crate) fn live() -> Self {
        Metrics {
            step: 0,
            live: true,
            cpu: Vec::new(),
            memory: Vec::new(),
            down: Vec::new(),
            up: Vec::new(),
        }
    }

    /// What the badge of every metric says.
    pub(crate) fn capability(&self) -> Capability {
        if self.live {
            Capability::Supported
        } else {
            Capability::Simulated
        }
    }

    /// Where the samples come from (a key), or why they are simulated (the
    /// machine's words): show it through `controls::words`.
    pub(crate) fn note(&self) -> &'static str {
        if self.live {
            "system.metrics.live"
        } else if native::SUPPORTED {
            "system.metrics.simulated"
        } else {
            native::why_not()
        }
    }

    /// One sample per series; the oldest leaves past [`HISTORY`].
    pub(crate) fn record(&mut self, sample: Sample) {
        for (series, value) in [
            (&mut self.cpu, sample.cpu),
            (&mut self.memory, sample.memory),
            (&mut self.down, sample.down),
            (&mut self.up, sample.up),
        ] {
            series.push((value * 10.0).round() / 10.0);
            if series.len() > HISTORY {
                series.remove(0);
            }
        }
    }

    /// One more second: the mean of the machine's samples since the last
    /// tick, or a simulated one; a live source with nothing new adds none.
    pub(crate) fn tick(&mut self, sampler: Option<&Sampler>) {
        match sampler {
            Some(sampler) => {
                if let Some(sample) = sampler.take() {
                    self.record(sample);
                }
            }
            None => self.step(),
        }
    }

    /// One more simulated sample per series.
    pub(crate) fn step(&mut self) {
        self.step = self.step.wrapping_add(1);
        let n = self.step;
        let last = |v: &[f64]| v.last().copied().unwrap_or_default();
        // CPU wanders with spikes, memory drifts, the network bursts.
        let spike = if noise(9, n) > 0.9 { 35.0 } else { 0.0 };
        let cpu =
            (last(&self.cpu) * 0.6 + (8.0 + 50.0 * noise(1, n)) * 0.4 + spike).clamp(2.0, 99.0);
        let memory = (last(&self.memory) + (noise(2, n) - 0.5) * 4.0).clamp(35.0, 85.0);
        let burst = if noise(3, n) > 0.8 { 1800.0 } else { 0.0 };
        let down = (60.0 + 500.0 * noise(4, n) + burst).round();
        let up = (10.0 + 120.0 * noise(5, n)).round();
        self.record(Sample {
            cpu,
            memory,
            down,
            up,
        });
    }

    pub(crate) fn cpu_now(&self) -> f64 {
        self.cpu.last().copied().unwrap_or_default()
    }

    pub(crate) fn memory_now(&self) -> f64 {
        self.memory.last().copied().unwrap_or_default()
    }

    pub(crate) fn down_now(&self) -> f64 {
        self.down.last().copied().unwrap_or_default()
    }

    pub(crate) fn up_now(&self) -> f64 {
        self.up.last().copied().unwrap_or_default()
    }
}

/// A rate in KB/s as people read it: KB/s under a thousand, MB/s above.
pub(crate) fn rate(kb_per_second: f64) -> String {
    if kb_per_second >= 1000.0 {
        format!("{:.1} MB/s", kb_per_second / 1000.0)
    } else {
        format!("{kb_per_second:.0} KB/s")
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_history_stays_full_and_in_range() {
        let mut m = Metrics::new();
        assert_eq!(m.cpu.len(), HISTORY);
        for _ in 0..200 {
            m.step();
        }
        assert_eq!(m.memory.len(), HISTORY);
        assert!(m.cpu.iter().all(|v| (2.0..=99.0).contains(v)));
        assert!(m.memory.iter().all(|v| (35.0..=85.0).contains(v)));
        assert!(m.down.iter().all(|v| *v >= 60.0));
    }

    #[test]
    fn a_step_moves_the_window_by_one() {
        let mut m = Metrics::new();
        let before = m.cpu.clone();
        m.step();
        assert_eq!(m.cpu[..HISTORY - 1], before[1..]);
    }

    #[test]
    fn runs_are_reproducible() {
        let (mut a, mut b) = (Metrics::new(), Metrics::new());
        a.step();
        b.step();
        assert_eq!(a, b);
    }

    #[test]
    fn a_live_history_fills_from_the_machines_samples() {
        let mut m = Metrics::live();
        assert_eq!(m.capability(), Capability::Supported);
        assert!(m.cpu.is_empty());
        for i in 0..(HISTORY + 5) {
            m.record(Sample {
                cpu: i as f64,
                memory: 50.04,
                down: 1.0,
                up: 2.0,
            });
        }
        assert_eq!(m.cpu.len(), HISTORY);
        assert_eq!(m.cpu_now(), (HISTORY + 4) as f64);
        // Rounded to a tenth, as the simulated samples are.
        assert_eq!(m.memory_now(), 50.0);
        assert_eq!(Metrics::new().capability(), Capability::Simulated);
    }

    #[test]
    fn a_tick_without_a_sampler_simulates_one_sample() {
        let (mut ticked, mut stepped) = (Metrics::new(), Metrics::new());
        ticked.tick(None);
        stepped.step();
        assert_eq!(ticked, stepped);
    }

    #[test]
    fn rates_switch_units_at_a_thousand() {
        assert_eq!(rate(240.0), "240 KB/s");
        assert_eq!(rate(1850.0), "1.9 MB/s");
    }
}
