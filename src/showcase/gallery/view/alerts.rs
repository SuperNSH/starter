//! Alerts: inline alerts in every tone, closable banners, the system's
//! alert dialog in its confirm, must-answer, dismissable and input modes,
//! and hover cards that open after a short or a long rest.

use nsh_base::{AlertDialogInput, alert_dialog, hover_card};

use crate::store::locale::text as tr;

use super::basics::filled;
use super::keys_tags::Tone;
use super::*;

/// The string under `key` now, for a call that takes its text once.
fn now(key: &'static str) -> String {
    tr(key)()
}

fn alert(
    tone: Tone,
    mark: &'static str,
    title: &'static str,
    body: &'static str,
) -> impl IntoElement {
    view()
        .flex_row()
        .gap_3()
        .p_3()
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || tone.color().opacity(0.4))
        .bg(move || tone.color().opacity(0.08))
        .role(AccessibilityRole::Alert)
        .child(text(mark).text_sm().text_color(move || tone.color()))
        .child(
            view()
                .flex_1()
                .gap_0p5()
                .child(
                    text(tr(title))
                        .text_sm()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(move || theme().foreground),
                )
                .child(text::muted(tr(body))),
        )
}

const BANNERS: [(Tone, &str); 4] = [
    (Tone::Info, "gallery.alerts.banner_info"),
    (Tone::Success, "gallery.alerts.banner_success"),
    (Tone::Warning, "gallery.alerts.banner_warning"),
    (Tone::Danger, "gallery.alerts.banner_danger"),
];

fn banner(at: usize, open: Signal<Vec<bool>>) -> impl IntoElement {
    let (tone, message) = BANNERS[at];
    when(
        move || open.get()[at],
        move || {
            view()
                .flex_row()
                .items_center()
                .gap_2()
                .px_3()
                .py_1()
                .bg(move || tone.color().opacity(0.15))
                .child(view().flex_1().child(text::body(tr(message))))
                .child(button::icon_button(
                    "✕",
                    [
                        "Close info",
                        "Close success",
                        "Close warning",
                        "Close error",
                    ][at],
                    move || open.update(|o| o[at] = false),
                ))
        },
    )
}

/// What the last alert came back with, read in the current language.
#[derive(Clone, PartialEq)]
enum Answer {
    None,
    Chose(String, Option<String>),
    Closed,
    Failed(String),
}

impl Answer {
    fn line(&self) -> String {
        match self {
            Answer::None => tr("gallery.alerts.no_answer")(),
            Answer::Chose(action, Some(value)) => filled(
                "gallery.alerts.answered_with",
                &[("action", action.clone()), ("value", value.clone())],
            ),
            Answer::Chose(action, None) => {
                filled("gallery.alerts.answered", &[("action", action.clone())])
            }
            Answer::Closed => tr("gallery.alerts.closed")(),
            Answer::Failed(error) => filled("gallery.alerts.failed", &[("error", error.clone())]),
        }
    }
}

/// The system's alert, `ask`ed in a task: its answer goes to `answer`.
fn ask(dialog: nsh_base::AlertDialogOptions, answer: Signal<Answer>) {
    spawn(async move {
        let said = match dialog.show().await {
            Ok(result) => match (result.action, result.value) {
                (Some(action), value) => {
                    Answer::Chose(action.to_string(), value.map(|v| v.to_string()))
                }
                (None, _) => Answer::Closed,
            },
            Err(error) => Answer::Failed(error.to_string()),
        };
        answer.set(said);
    });
}

fn timed_card(label: &'static str, delay: f64) -> impl IntoElement {
    hover_card()
        .open_delay(delay)
        .close_delay(200.0)
        .offset(px(6.0))
        .popup_style(popups::popup_surface)
        .trigger(
            view()
                .px_3()
                .py_1p5()
                .rounded(move || theme().radius)
                .border_1()
                .border_color(move || theme().border)
                .test_id(&format!("hover-{}", delay as u32))
                .child(text::body(tr(label))),
        )
        .child(view().p_3().max_w(px(220.0)).child(text::muted(move || {
            filled(
                "gallery.alerts.hover_opened",
                &[("ms", (delay as u32).to_string())],
            )
        })))
}

pub(super) fn alerts_section() -> impl IntoElement {
    let open = signal(vec![true; BANNERS.len()]);
    let answer = signal(Answer::None);
    let small = |label: &'static str, run: Box<dyn Fn()>| {
        button::button_with(
            tr(label),
            button::ButtonVariant::Outline,
            button::ButtonSize::Small,
            false,
            None,
            run,
        )
    };
    layout::section(
        tr("gallery.alerts.title"),
        view()
            .flex_col()
            .gap_3()
            .child(alert(
                Tone::Info,
                "ℹ",
                "gallery.alerts.info_title",
                "gallery.alerts.info_body",
            ))
            .child(alert(
                Tone::Success,
                "✓",
                "gallery.alerts.success_title",
                "gallery.alerts.success_body",
            ))
            .child(alert(
                Tone::Warning,
                "!",
                "gallery.alerts.warning_title",
                "gallery.alerts.warning_body",
            ))
            .child(alert(
                Tone::Danger,
                "✕",
                "gallery.alerts.danger_title",
                "gallery.alerts.danger_body",
            ))
            .child(text::label(tr("gallery.alerts.banners")))
            .child(
                view()
                    .rounded(move || theme().radius)
                    .overflow_hidden()
                    .children((0..BANNERS.len()).map(move |at| banner(at, open))),
            )
            .child(when(
                move || open.with(|o| o.iter().all(|b| !b)),
                move || {
                    button::button_with(
                        tr("gallery.alerts.show_banners"),
                        button::ButtonVariant::Ghost,
                        button::ButtonSize::Small,
                        false,
                        None,
                        move || open.set(vec![true; BANNERS.len()]),
                    )
                },
            ))
            .child(text::label(tr("gallery.alerts.alert_dialog")))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .child(small(
                        "gallery.alerts.discard_draft",
                        Box::new(move || {
                            ask(
                                alert_dialog()
                                    .title(now("gallery.alerts.discard_title"))
                                    .description(now("gallery.alerts.discard_body"))
                                    .cancel("keep", now("gallery.alerts.keep_editing"))
                                    .destructive("discard", now("gallery.alerts.discard")),
                                answer,
                            )
                        }),
                    ))
                    .child(small(
                        "gallery.alerts.request_permission",
                        Box::new(move || {
                            // Must be answered: neither Escape nor a press
                            // outside closes it.
                            ask(
                                alert_dialog()
                                    .title(now("gallery.alerts.permission_title"))
                                    .description(now("gallery.alerts.permission_body"))
                                    .close_on_escape(false)
                                    .close_on_backdrop_press(false)
                                    .cancel("deny", now("gallery.alerts.deny"))
                                    .action("allow", now("gallery.alerts.allow")),
                                answer,
                            )
                        }),
                    ))
                    .child(small(
                        "gallery.alerts.share_options",
                        Box::new(move || {
                            ask(
                                alert_dialog()
                                    .title(now("gallery.alerts.share_title"))
                                    .action_sheet()
                                    .action("link", now("gallery.alerts.copy_link"))
                                    .action("mail", now("gallery.alerts.email"))
                                    .cancel("cancel", now("gallery.alerts.cancel")),
                                answer,
                            )
                        }),
                    ))
                    .child(small(
                        "gallery.alerts.rename",
                        Box::new(move || {
                            ask(
                                alert_dialog()
                                    .title(now("gallery.alerts.rename_title"))
                                    .input(
                                        AlertDialogInput::new()
                                            .default_value(now("gallery.alerts.rename_default"))
                                            .select_text_on_focus(true)
                                            .required(true),
                                    )
                                    .cancel("cancel", now("gallery.alerts.cancel"))
                                    .action("rename", now("gallery.alerts.rename_action")),
                                answer,
                            )
                        }),
                    )),
            )
            .child(text::muted(move || answer.with(Answer::line)))
            .child(text::label(tr("gallery.alerts.hover_timing")))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_3()
                    .child(timed_card("gallery.alerts.fast_open", 200.0))
                    .child(timed_card("gallery.alerts.slow_open", 1000.0)),
            ),
    )
}
