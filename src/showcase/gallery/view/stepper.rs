//! A wizard's step indicator: numbered steps, done ones checked, the
//! current one ringed, joined by lines, with Back and Next.

use super::*;

const STEPS: [(&str, &str); 4] = [
    ("Order details", "What you are buying."),
    ("Shipping", "Where it goes."),
    ("Preview", "Check before you pay."),
    ("Finish", "Confirmation and receipt."),
];

/// Where a step stands against the current one.
#[derive(Clone, Copy, PartialEq, Debug)]
pub(super) enum Stage {
    Done,
    Current,
    Upcoming,
}

pub(super) fn stage(at: usize, current: usize) -> Stage {
    match at.cmp(&current) {
        std::cmp::Ordering::Less => Stage::Done,
        std::cmp::Ordering::Equal => Stage::Current,
        std::cmp::Ordering::Greater => Stage::Upcoming,
    }
}

fn dot(at: usize, step: Signal<usize>) -> impl IntoElement {
    let stage = move || stage(at, step.get());
    view()
        .size(px(28.0))
        .flex_shrink_0()
        .rounded_full()
        .items_center()
        .justify_center()
        .border_2()
        .border_color(move || match stage() {
            Stage::Upcoming => theme().border,
            _ => theme().primary,
        })
        .bg(move || match stage() {
            Stage::Done => theme().primary,
            _ => theme().background,
        })
        .child(
            text(move || match stage() {
                Stage::Done => "✓".to_owned(),
                _ => (at + 1).to_string(),
            })
            .text_xs()
            .font_weight(FontWeight::SEMIBOLD)
            .text_color(move || match stage() {
                Stage::Done => theme().primary_foreground,
                Stage::Current => theme().primary,
                Stage::Upcoming => theme().muted_foreground,
            }),
        )
}

fn line(at: usize, step: Signal<usize>, vertical: bool) -> impl IntoElement {
    let line = view().bg(move || {
        if at < step.get() {
            theme().primary
        } else {
            theme().border
        }
    });
    if vertical {
        line.w(px(2.0)).min_h(px(16.0)).ml(px(13.0))
    } else {
        line.h(px(2.0)).flex_1().min_w(px(12.0))
    }
}

fn title(at: usize, step: Signal<usize>) -> impl IntoElement {
    text(STEPS[at].0)
        .text_sm()
        .number_of_lines(1)
        .font_weight(FontWeight::MEDIUM)
        .text_color(move || {
            if stage(at, step.get()) == Stage::Upcoming {
                theme().muted_foreground
            } else {
                theme().foreground
            }
        })
}

/// The steps, across or (`vertical`) down with each step's description,
/// then Back and Next; `step` is the current one.
pub(super) fn stepper(step: Signal<usize>, vertical: bool) -> impl IntoElement {
    let last = STEPS.len() - 1;
    let steps = if vertical {
        let mut column = view().flex_col();
        for (at, (_, description)) in STEPS.iter().enumerate() {
            if at > 0 {
                column = column.child(line(at - 1, step, true));
            }
            column = column.child(
                view()
                    .flex_row()
                    .items_center()
                    .gap_3()
                    .child(dot(at, step))
                    .child(
                        view()
                            .child(title(at, step))
                            .child(text::muted(*description)),
                    ),
            );
        }
        column
    } else {
        let mut row = view().flex_row().items_center().gap_2();
        for at in 0..STEPS.len() {
            if at > 0 {
                row = row.child(line(at - 1, step, false));
            }
            row = row.child(dot(at, step));
        }
        view().gap_2().child(row).child(text::body(move || {
            format!(
                "Step {} of {}: {}",
                step.get() + 1,
                STEPS.len(),
                STEPS[step.get()].0
            )
        }))
    };
    let (back, next) = if vertical {
        ("Back a step", "Next step")
    } else {
        ("Back", "Next")
    };
    view().gap_3().child(steps).child(
        view()
            .flex_row()
            .gap_2()
            .child(button::button_with(
                back,
                button::ButtonVariant::Outline,
                button::ButtonSize::Small,
                move || step.get() == 0,
                None,
                move || step.update(|s| *s = s.saturating_sub(1)),
            ))
            .child(button::button_with(
                next,
                button::ButtonVariant::Primary,
                button::ButtonSize::Small,
                move || step.get() == last,
                None,
                move || step.update(|s| *s = (*s + 1).min(last)),
            )),
    )
}

#[cfg(test)]
mod tests {
    use super::{Stage, stage};

    #[test]
    fn steps_before_the_current_are_done() {
        assert_eq!(stage(0, 2), Stage::Done);
        assert_eq!(stage(2, 2), Stage::Current);
        assert_eq!(stage(3, 2), Stage::Upcoming);
    }
}
