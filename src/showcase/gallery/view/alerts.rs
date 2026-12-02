//! Alerts: inline alerts in every tone, closable banners, the system's
//! alert dialog in its confirm, must-answer, dismissable and input modes,
//! and hover cards that open after a short or a long rest.

use nsh_base::{AlertDialogInput, alert_dialog, hover_card};

use super::keys_tags::Tone;
use super::*;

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
                    text(title)
                        .text_sm()
                        .font_weight(FontWeight::SEMIBOLD)
                        .text_color(move || theme().foreground),
                )
                .child(text::muted(body)),
        )
}

const BANNERS: [(Tone, &str); 4] = [
    (Tone::Info, "A desktop update installs after you restart."),
    (Tone::Success, "All 1,284 records finished importing."),
    (Tone::Warning, "Your API key expires in 6 days."),
    (Tone::Danger, "Live updates are disconnected."),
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
                .child(view().flex_1().child(text::body(message)))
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

/// The system's alert, `ask`ed in a task: its answer goes to `answer`.
fn ask(dialog: nsh_base::AlertDialogOptions, answer: Signal<String>) {
    spawn(async move {
        let said = match dialog.show().await {
            Ok(result) => match (result.action, result.value) {
                (Some(action), Some(value)) => format!("Answered {action} with “{value}”"),
                (Some(action), None) => format!("Answered {action}"),
                (None, _) => "Closed without a choice".to_owned(),
            },
            Err(error) => format!("The alert failed: {error}"),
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
                .child(text::body(label)),
        )
        .child(view().p_3().max_w(px(220.0)).child(text::muted(format!(
            "This card opened after {} ms",
            delay as u32
        ))))
}

pub(super) fn alerts_section() -> impl IntoElement {
    let open = signal(vec![true; BANNERS.len()]);
    let answer = signal("No answer yet".to_owned());
    let small = |label: &'static str, run: Box<dyn Fn()>| {
        button::button_with(
            label,
            button::ButtonVariant::Outline,
            button::ButtonSize::Small,
            false,
            None,
            move || run(),
        )
    };
    layout::section(
        "Alerts and hover cards",
        view()
            .flex_col()
            .gap_3()
            .child(alert(
                Tone::Info,
                "ℹ",
                "Scheduled maintenance",
                "Maintenance starts Friday at 22:00 UTC.",
            ))
            .child(alert(
                Tone::Success,
                "✓",
                "Transfer submitted",
                "It usually settles within one business day.",
            ))
            .child(alert(
                Tone::Warning,
                "!",
                "Storage almost full",
                "Free up space to keep syncing.",
            ))
            .child(alert(
                Tone::Danger,
                "✕",
                "Payment declined",
                "Unable to process your payment.",
            ))
            .child(text::label("Banners"))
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
                        "Show the banners again",
                        button::ButtonVariant::Ghost,
                        button::ButtonSize::Small,
                        false,
                        None,
                        move || open.set(vec![true; BANNERS.len()]),
                    )
                },
            ))
            .child(text::label("Alert dialog"))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .child(small(
                        "Discard draft…",
                        Box::new(move || {
                            ask(
                                alert_dialog()
                                    .title("Discard unsaved changes?")
                                    .description("Your edits since the last save will be lost.")
                                    .cancel("keep", "Keep editing")
                                    .destructive("discard", "Discard"),
                                answer,
                            )
                        }),
                    ))
                    .child(small(
                        "Request permission…",
                        Box::new(move || {
                            // Must be answered: neither Escape nor a press
                            // outside closes it.
                            ask(
                                alert_dialog()
                                    .title("Network permission required")
                                    .description("Allow the app to reach the network?")
                                    .close_on_escape(false)
                                    .close_on_backdrop_press(false)
                                    .cancel("deny", "Deny")
                                    .action("allow", "Allow"),
                                answer,
                            )
                        }),
                    ))
                    .child(small(
                        "Share options…",
                        Box::new(move || {
                            ask(
                                alert_dialog()
                                    .title("Share the report")
                                    .action_sheet()
                                    .action("link", "Copy link")
                                    .action("mail", "Email")
                                    .cancel("cancel", "Cancel"),
                                answer,
                            )
                        }),
                    ))
                    .child(small(
                        "Rename…",
                        Box::new(move || {
                            ask(
                                alert_dialog()
                                    .title("Rename the file")
                                    .input(
                                        AlertDialogInput::new()
                                            .default_value("Quarterly report")
                                            .select_text_on_focus(true)
                                            .required(true),
                                    )
                                    .cancel("cancel", "Cancel")
                                    .action("rename", "Rename"),
                                answer,
                            )
                        }),
                    )),
            )
            .child(text::muted(move || answer.get()))
            .child(text::label("Hover card timing"))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_3()
                    .child(timed_card("Fast open (200 ms)", 200.0))
                    .child(timed_card("Slow open (1000 ms)", 1000.0)),
            ),
    )
}
