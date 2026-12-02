//! The swipe-to-dismiss rows: a horizontal pan bound to `translate_x`,
//! its end projected to a snap point — open, recovered, or gone. Only `x`
//! is bound, so a vertical drag stays with the scroll view around the rows.

use nsh_base::theme;
use nsh_core::{element::LayoutAnimation, prelude::*};

use crate::store::locale;
use crate::ui;

use super::{Said, api_line, section, status_line};

/// Where the row springs open to: the Delete underlay's width.
const OPEN: f32 = 96.0;
/// A projection past this far dismisses the row outright.
const FLING_AWAY: f32 = -180.0;
/// A projection past half the open width snaps open.
const OPEN_HALF: f32 = -48.0;

/// Where a released row settles.
#[derive(Debug, Clone, Copy, PartialEq)]
enum Settle {
    Dismiss,
    Open,
    Recover,
}

/// Where a pan that ends with `projected` settles; a pan the system
/// cancelled always recovers, whatever its fling.
fn settling(projected: f32, cancelled: bool) -> Settle {
    if cancelled {
        Settle::Recover
    } else if projected < FLING_AWAY {
        Settle::Dismiss
    } else if projected < OPEN_HALF {
        Settle::Open
    } else {
        Settle::Recover
    }
}

/// A row of the list.
#[derive(Debug, Clone, PartialEq)]
struct Task {
    id: u32,
    title: &'static str,
}

/// The list's rows.
const TASKS: [Task; 4] = [
    Task {
        id: 1,
        title: "Alpha",
    },
    Task {
        id: 2,
        title: "Beta",
    },
    Task {
        id: 3,
        title: "Gamma",
    },
    Task {
        id: 4,
        title: "Delta",
    },
];

/// One row: the front card pans; what it projects to decides open,
/// recovery or dismissal. Its title is its test id, so a step finds one
/// row.
fn row(task: Task, rows: Signal<Vec<Task>>, log: Signal<Vec<Said>>) -> impl IntoElement {
    let x = animated_value(0.0);
    let title = task.title;
    let on_pan_end = {
        let (task, rows, log) = (task.clone(), rows, log);
        move |e: &PanEvent| {
            // Project where the fling lands, then settle on a snap point.
            let projected = e.value_x.unwrap_or(0.0) + e.velocity_x * 0.2;
            let settle = Spring {
                velocity: Some(e.velocity_x),
                ..Spring::default()
            };
            let to = match settling(projected, e.cancelled) {
                Settle::Dismiss => return dismiss(task.clone(), rows, log),
                Settle::Open => -OPEN,
                Settle::Recover => 0.0,
            };
            let said = if to == 0.0 {
                "motion.swipe.recovered"
            } else {
                "motion.swipe.opened"
            };
            note(log, Said::new(said).with("title", task.title));
            x.spring(to, settle);
        }
    };
    view()
        .overflow_hidden()
        .rounded(move || theme().radius)
        .child(
            view()
                .absolute()
                .right_0()
                .top_0()
                .bottom_0()
                .w(px(OPEN))
                .bg(move || theme().destructive)
                .items_center()
                .justify_center()
                .on_press(move |_: &()| dismiss(task.clone(), rows, log))
                .role(AccessibilityRole::Button)
                .label(format!("Delete {title}"))
                .active(|s| s.opacity(0.7))
                .child(
                    text(locale::text("motion.swipe.delete"))
                        .text_size(px(13.0))
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(crate::ui::tokens::destructive_foreground()),
                ),
        )
        .child(
            view()
                .test_id(title)
                .flex_row()
                .items_center()
                .gap(px(10.0))
                .h(px(56.0))
                .px(px(14.0))
                .bg(move || theme().card)
                .border_1()
                .border_color(move || theme().border)
                .rounded(move || theme().radius)
                .pan_values(Some(&x), None)
                .on_pan_end(on_pan_end)
                .bind_translate_x(&x)
                .child(
                    view()
                        .size(px(10.0))
                        .rounded(px(5.0))
                        .bg(move || theme().primary),
                )
                .child(
                    text(title)
                        .text_size(px(15.0))
                        .font_weight(FontWeight::MEDIUM)
                        .text_color(move || theme().card_foreground),
                ),
        )
}

/// Adds `entry` to the log, latest first, at most three kept.
fn note(log: Signal<Vec<Said>>, entry: Said) {
    log.update(|log| {
        log.insert(0, entry);
        log.truncate(3);
    });
}

/// Takes the row out of the data; the removal animates as a layout change.
fn dismiss(task: Task, rows: Signal<Vec<Task>>, log: Signal<Vec<Said>>) {
    animate_layout(LayoutAnimation::EASE_IN_EASE_OUT);
    rows.update(|rows| rows.retain(|t| t.id != task.id));
    note(
        log,
        Said::new("motion.swipe.dismissed").with("title", task.title),
    );
}

pub(crate) fn swipe_rows() -> impl IntoElement {
    let (rows, log) = (signal(TASKS.to_vec()), signal(Vec::<Said>::new()));
    section(
        "motion.swipe.title",
        "motion.swipe.subtitle",
        view()
            .flex_col()
            .gap(px(10.0))
            .child(each(
                rows,
                |task: &Task| task.id,
                move |task: ReadSignal<Task>, _: ReadSignal<usize>| {
                    let task = task.get();
                    row(task, rows, log)
                },
            ))
            .child(when(
                // The restore is there while any row is missing.
                move || rows.with(|r| r.len() < TASKS.len()),
                move || {
                    ui::button::button_with(
                        locale::text("motion.swipe.restore"),
                        ui::button::ButtonVariant::Secondary,
                        ui::button::ButtonSize::Medium,
                        false,
                        Some("Restore rows"),
                        {
                            let rows = rows;
                            move || {
                                animate_layout(LayoutAnimation::EASE_IN_EASE_OUT);
                                rows.set(TASKS.to_vec());
                            }
                        },
                    )
                },
            ))
            .child(status_line("swipe-log", move || log_line(log)))
            .child(api_line(
                "motion.swipe.api",
                "pan_values(Some(&x), None) + on_pan_end",
            )),
    )
}

/// The log, latest first, on one line, in the app's language.
fn log_line(log: Signal<Vec<Said>>) -> String {
    if log.with(Vec::is_empty) {
        locale::text("motion.swipe.nothing")()
    } else {
        log.with(|log| log.iter().map(Said::text).collect::<Vec<_>>().join(" · "))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_cancelled_pan_recovers_whatever_its_fling() {
        assert_eq!(settling(-400.0, false), Settle::Dismiss);
        assert_eq!(settling(-60.0, false), Settle::Open);
        assert_eq!(settling(-10.0, false), Settle::Recover);
        assert_eq!(settling(-400.0, true), Settle::Recover);
        assert_eq!(settling(-60.0, true), Settle::Recover);
    }
}
