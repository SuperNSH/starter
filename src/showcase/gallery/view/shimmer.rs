//! Shimmer: a highlight band that sweeps across a status line on the app
//! clock, in theme colors, at several speeds and widths, either way, or
//! once with a replay.

use std::time::Duration;

use super::*;

/// The clock's step for every sweep.
const TICK: Duration = Duration::from_millis(50);

/// The characters lit at `progress` (0 to 1) of a sweep over `len`
/// characters: a band `spread` of the text wide on each side of its
/// center, which travels from before the start to past the end (back
/// when `reverse`).
pub(super) fn band(
    len: usize,
    progress: f32,
    spread: f32,
    reverse: bool,
) -> std::ops::Range<usize> {
    let len_f = len as f32;
    let half = (spread * len_f).max(1.0);
    let travel = progress.clamp(0.0, 1.0) * (len_f + 2.0 * half) - half;
    let center = if reverse { len_f - travel } else { travel };
    let start = (center - half).max(0.0).round() as usize;
    let end = ((center + half).max(0.0).round() as usize).min(len);
    start.min(end)..end
}

/// One shimmering line.
#[derive(Clone, Copy)]
struct Sweep {
    /// The line's string key.
    label: &'static str,
    color: fn() -> AdaptiveColor,
    duration: Duration,
    spread: f32,
    reverse: bool,
}

fn sweep(label: &'static str) -> Sweep {
    Sweep {
        label,
        color: || theme().foreground,
        duration: Duration::from_secs(2),
        spread: 0.3,
        reverse: false,
    }
}

/// `line` drawn with its band at `progress`, muted elsewhere.
fn shimmer_text(line: Sweep, progress: Signal<f32>) -> impl IntoElement {
    dynamic(move || {
        let chars: Vec<char> = tf(line.label, &[]).chars().collect();
        let lit = band(chars.len(), progress.get(), line.spread, line.reverse);
        let runs = [
            (chars[..lit.start].iter().collect::<String>(), false),
            (chars[lit.clone()].iter().collect::<String>(), true),
            (chars[lit.end..].iter().collect::<String>(), false),
        ];
        text("")
            .text_sm()
            .text_color(move || theme().muted_foreground)
            .children(
                runs.into_iter()
                    .filter(|(run, _)| !run.is_empty())
                    .map(move |(run, on)| {
                        let t = text(run);
                        if on {
                            t.text_color(line.color)
                                .font_weight(FontWeight::MEDIUM)
                                .into_element()
                        } else {
                            t.into_element()
                        }
                    }),
            )
            .into_element()
    })
}

/// A line that sweeps over and over (or, `once`, a single time until
/// `replays` changes).
fn shimmer(line: Sweep, once: bool, replays: Signal<u32>) -> impl IntoElement {
    let progress = signal(0.0_f32);
    let step = TICK.as_secs_f32() / line.duration.as_secs_f32();
    effect(move || {
        replays.get();
        progress.set(0.0);
    });
    effect(move || {
        set_interval(TICK, move || {
            let at = progress.get_untracked();
            match (at + step >= 1.0, once) {
                (true, true) => progress.set(1.0),
                (true, false) => progress.set(0.0),
                (false, _) => progress.set(at + step),
            }
        });
    });
    shimmer_text(line, progress)
}

pub(super) fn shimmer_section() -> impl IntoElement {
    let replays = signal(0_u32);
    let never = signal(0_u32);
    let row = |caption: &'static str, lines: Vec<AnyElement>| {
        view()
            .gap_1()
            .child(text::label(locale::text(caption)))
            .children(lines)
    };
    layout::section(
        heading("Shimmer"),
        view()
            .flex_col()
            .gap_3()
            .child(row(
                "gallery.shimmer.default",
                vec![
                    shimmer(sweep("gallery.shimmer.thinking"), false, never).into_element(),
                    shimmer(sweep("gallery.shimmer.searching"), false, never).into_element(),
                ],
            ))
            .child(row(
                "gallery.shimmer.color",
                vec![
                    shimmer(
                        Sweep {
                            color: || theme().primary,
                            ..sweep("gallery.shimmer.primary")
                        },
                        false,
                        never,
                    )
                    .into_element(),
                    shimmer(
                        Sweep {
                            color: crate::ui::tokens::success,
                            ..sweep("gallery.shimmer.success")
                        },
                        false,
                        never,
                    )
                    .into_element(),
                ],
            ))
            .child(row(
                "gallery.shimmer.duration",
                vec![
                    shimmer(
                        Sweep {
                            duration: Duration::from_secs(1),
                            ..sweep("gallery.shimmer.quick")
                        },
                        false,
                        never,
                    )
                    .into_element(),
                    shimmer(
                        Sweep {
                            duration: Duration::from_secs(4),
                            ..sweep("gallery.shimmer.relaxed")
                        },
                        false,
                        never,
                    )
                    .into_element(),
                ],
            ))
            .child(row(
                "gallery.shimmer.spread",
                vec![
                    shimmer(
                        Sweep {
                            spread: 0.12,
                            ..sweep("gallery.shimmer.narrow")
                        },
                        false,
                        never,
                    )
                    .into_element(),
                    shimmer(
                        Sweep {
                            spread: 0.6,
                            ..sweep("gallery.shimmer.wide")
                        },
                        false,
                        never,
                    )
                    .into_element(),
                    shimmer(
                        Sweep {
                            reverse: true,
                            ..sweep("gallery.shimmer.reverse")
                        },
                        false,
                        never,
                    )
                    .into_element(),
                ],
            ))
            .child(
                view()
                    .flex_row()
                    .items_center()
                    .gap_3()
                    .child(shimmer(sweep("gallery.shimmer.once"), true, replays))
                    .child(button::button_with(
                        locale::text("gallery.shimmer.replay"),
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Small,
                        false,
                        Some("Replay the sweep"),
                        move || replays.update(|n| *n += 1),
                    )),
            ),
    )
}

#[cfg(test)]
mod tests {
    use super::band;

    #[test]
    fn the_band_travels_across_and_off_the_text() {
        assert_eq!(band(10, 0.0, 0.3, false), 0..0);
        assert_eq!(band(10, 0.5, 0.3, false), 2..8);
        assert_eq!(band(10, 1.0, 0.3, false), 10..10);
        // Reversed, it starts at the end.
        assert_eq!(band(10, 0.25, 0.3, true), 6..10);
        assert_eq!(band(10, 0.25, 0.3, false), 0..4);
    }
}
