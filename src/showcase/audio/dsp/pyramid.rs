//! A min/max/RMS pyramid over a clip: level 0 summarises fixed buckets
//! of samples, each level above halves the count. A drawn column reads
//! the coarsest level that still resolves it, so any zoom costs about one
//! bucket per column.

/// The summary of a run of samples. Squares are summed (not RMS) so two
/// summaries merge exactly.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Summary {
    pub min: f32,
    pub max: f32,
    sum_sq: f32,
    count: u32,
}

impl Summary {
    const EMPTY: Summary = Summary {
        min: f32::INFINITY,
        max: f32::NEG_INFINITY,
        sum_sq: 0.0,
        count: 0,
    };

    fn add(&mut self, s: f32) {
        self.min = self.min.min(s);
        self.max = self.max.max(s);
        self.sum_sq += s * s;
        self.count += 1;
    }

    fn merge(&mut self, o: &Summary) {
        self.min = self.min.min(o.min);
        self.max = self.max.max(o.max);
        self.sum_sq += o.sum_sq;
        self.count += o.count;
    }

    pub fn rms(&self) -> f32 {
        if self.count == 0 {
            0.0
        } else {
            (self.sum_sq / self.count as f32).sqrt()
        }
    }

    pub fn is_empty(&self) -> bool {
        self.count == 0
    }

    /// Min, max and RMS of `samples`; empty for none.
    pub fn of(samples: &[f32]) -> Summary {
        let mut s = Summary::EMPTY;
        samples.iter().for_each(|&x| s.add(x));
        s
    }
}

pub struct Pyramid {
    samples: Vec<f32>,
    /// Samples per bucket at level 0.
    base: usize,
    levels: Vec<Vec<Summary>>,
}

impl Pyramid {
    pub fn new(samples: Vec<f32>, base: usize) -> Self {
        let mut levels = vec![samples.chunks(base).map(Summary::of).collect::<Vec<_>>()];
        while levels.last().is_some_and(|l| l.len() > 1) {
            let up = levels
                .last()
                .unwrap_or(&Vec::new())
                .chunks(2)
                .map(|pair| {
                    let mut s = pair[0];
                    pair.iter().skip(1).for_each(|o| s.merge(o));
                    s
                })
                .collect();
            levels.push(up);
        }
        Self {
            samples,
            base,
            levels,
        }
    }

    /// The summary of samples `from..to`: whole buckets of the coarsest
    /// level that has one inside the range, the ragged ends (each shorter
    /// than a bucket of that level) from finer levels or raw samples.
    pub fn summary(&self, from: usize, to: usize) -> Summary {
        let to = to.min(self.samples.len());
        if from >= to {
            return Summary::EMPTY;
        }
        let whole = |level: usize| {
            let size = self.base << level;
            (from.div_ceil(size), to / size)
        };
        let (first, last) = whole(0);
        if first >= last {
            return Summary::of(&self.samples[from..to]);
        }
        // A bucket two levels up holds whole buckets one level up, so the
        // first level without one ends the climb.
        let mut level = 0;
        while level + 1 < self.levels.len() && {
            let (a, b) = whole(level + 1);
            a < b
        } {
            level += 1;
        }
        let size = self.base << level;
        let (first, last) = whole(level);
        let mut s = self.summary(from, first * size);
        for b in &self.levels[level][first..last] {
            s.merge(b);
        }
        s.merge(&self.summary(last * size, to));
        s
    }

    /// `columns` summaries splitting samples `from..to` evenly.
    pub fn columns(&self, from: f64, to: f64, columns: usize) -> Vec<Summary> {
        let step = (to - from) / columns.max(1) as f64;
        (0..columns)
            .map(|c| {
                let a = (from + step * c as f64).max(0.0) as usize;
                let b = ((from + step * (c + 1) as f64).max(0.0) as usize).max(a + 1);
                self.summary(a, b)
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn ramp(n: usize) -> Vec<f32> {
        (0..n)
            .map(|i| ((i * 37) % 101) as f32 / 50.0 - 1.0)
            .collect()
    }

    #[test]
    fn levels_halve_up_to_one_bucket() {
        let p = Pyramid::new(ramp(1000), 16);
        assert_eq!(p.levels[0].len(), 63);
        assert_eq!(p.levels.last().map(Vec::len), Some(1));
    }

    #[test]
    fn any_range_matches_a_direct_scan() {
        let data = ramp(5000);
        let p = Pyramid::new(data.clone(), 16);
        for &(a, b) in &[
            (0, 5000),
            (3, 7),
            (17, 4099),
            (100, 116),
            (999, 3001),
            (4990, 6000),
        ] {
            let fast = p.summary(a, b);
            let slow = Summary::of(&data[a..b.min(5000)]);
            assert_eq!(
                (fast.min, fast.max, fast.count),
                (slow.min, slow.max, slow.count)
            );
            assert!((fast.rms() - slow.rms()).abs() < 1e-4);
        }
    }

    #[test]
    fn a_sweep_of_ranges_matches_a_direct_scan() {
        let data = ramp(3000);
        let p = Pyramid::new(data.clone(), 8);
        for a in (0..3000).step_by(29) {
            for b in (a + 1..3000).step_by(41) {
                let (fast, slow) = (p.summary(a, b), Summary::of(&data[a..b]));
                assert_eq!(
                    (fast.min, fast.max, fast.count),
                    (slow.min, slow.max, slow.count)
                );
            }
        }
    }

    #[test]
    fn columns_cover_the_range_and_an_empty_range_is_empty() {
        let p = Pyramid::new(ramp(800), 8);
        let cols = p.columns(0.0, 800.0, 100);
        assert_eq!(cols.len(), 100);
        assert_eq!(cols.iter().map(|c| c.count).sum::<u32>(), 800);
        assert!(p.summary(900, 1000).is_empty());
    }
}
