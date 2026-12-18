//! `MenuBarChart`: the macOS status item whose title is a sparkline of the
//! CPU load.

use std::sync::atomic::{AtomicBool, Ordering};

use nsh_core::{JsonValue, prelude::*};

use crate::native::MENUBAR_CHART;

/// How many seconds of CPU load the sparkline shows.
#[cfg(target_os = "macos")]
pub(crate) const SAMPLES: usize = 12;

/// Whether the chart's status item is shown: it outlives the page that
/// shows it, so the next page reads it back.
static SHOWN: AtomicBool = AtomicBool::new(false);

/// Whether the chart is shown ([`MenuBarChart`] keeps it so).
pub(crate) fn shown() -> bool {
    SHOWN.load(Ordering::Relaxed)
}

#[cfg(target_os = "macos")]
pub(crate) fn set_shown(shown: bool) {
    SHOWN.store(shown, Ordering::Relaxed);
}

/// The props of [`MenuBarChart`].
#[derive(Debug, Clone, PartialEq, Props)]
pub struct MenuBarChartProps {
    /// Whether the status item is in the menu bar.
    pub shown: Prop<bool>,
}

/// The menu bar chart: a status item whose title is a sparkline of the last
/// twelve seconds of CPU load (`▁▂▃▄▅▆▇█`) with the current percentage,
/// sampled every second. It draws nothing of its own. Elsewhere than macOS
/// it renders an empty view.
#[component]
pub fn MenuBarChart(props: MenuBarChartProps) -> impl IntoElement {
    native(MENUBAR_CHART)
        .prop("shown", move || JsonValue::from(props.shown.get()))
        .absolute()
        .w(px(0.0))
        .h(px(0.0))
}

/// The sparkline of `samples` (percentages).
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

/// The status item's title for `samples`: the sparkline and the latest
/// percentage, or `CPU –` before the first sample.
#[cfg(any(target_os = "macos", test))]
pub(crate) fn title(samples: &[f32]) -> String {
    match samples.last() {
        Some(now) => format!("{} {:.0}%", sparkline(samples), now),
        None => "CPU –".to_owned(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_sparkline_maps_each_sample_to_a_bar_and_clamps() {
        assert_eq!(sparkline(&[0.0, 50.0, 100.0]), "▁▅█");
        assert_eq!(sparkline(&[-5.0, 140.0]), "▁█");
        assert_eq!(sparkline(&[]), "");
        assert_eq!(title(&[]), "CPU –");
        assert_eq!(title(&[10.0, 42.6]), "▂▄ 43%");
    }
}
