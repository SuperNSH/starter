//! Text for reading: a description list (across or stacked, bordered or
//! not), conversation markers and highlights, and text clamped to a line
//! budget with Show more.

use super::*;

const FACTS: [(&str, &str); 6] = [
    ("Name", "NSH starter"),
    ("Version", "0.7.1"),
    ("License", "MIT"),
    ("Platforms", "iOS, Android, macOS, Windows, Linux, web"),
    ("Repository", "github.com/SuperNSH/starter"),
    ("A long label for the category", "UI, desktop, framework"),
];

fn description_list(stacked: Signal<bool>, bordered: Signal<bool>) -> impl IntoElement {
    view()
        .flex_col()
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || {
            if bordered.get() {
                theme().border
            } else {
                theme().border.opacity(0.0)
            }
        })
        .children(FACTS.iter().enumerate().map(move |(at, (label, value))| {
            let row = view()
                .gap_x_4()
                .gap_y_0p5()
                .px_3()
                .py_2()
                .style_when(move || !stacked.get(), |s| s.flex_row())
                .style_when(
                    move || bordered.get() && at > 0,
                    |s| s.border_t_1().border_color(move || theme().border),
                )
                .style_when(
                    move || bordered.get() && at % 2 == 1,
                    |s| s.bg(move || theme().muted.opacity(0.5)),
                );
            row.child(
                view()
                    .style_when(move || !stacked.get(), |s| s.w(px(140.0)))
                    .flex_shrink_0()
                    .child(text::muted(*label)),
            )
            .child(
                view()
                    .flex_1()
                    .min_w(px(0.0))
                    .test_id(&format!("fact-{at}"))
                    .child(text::body(*value)),
            )
        }))
}

/// A conversation marker: a line of status between messages, plain,
/// centered between rules, or in a bordered pill.
#[derive(Clone, Copy)]
enum Marker {
    Plain,
    Separator,
    Bordered,
}

fn marker(kind: Marker, mark: Option<AnyElement>, label: &'static str) -> impl IntoElement {
    let rule = || view().flex_1().h(px(1.0)).bg(move || theme().border);
    let content = view()
        .flex_row()
        .items_center()
        .gap_1p5()
        .children(mark)
        .child(text::muted(label));
    match kind {
        Marker::Plain => view().flex_row().child(content),
        Marker::Separator => view()
            .flex_row()
            .items_center()
            .gap_3()
            .child(rule())
            .child(content)
            .child(rule()),
        Marker::Bordered => view().flex_row().justify_center().child(
            content
                .px_3()
                .py_1()
                .rounded_full()
                .border_1()
                .border_color(move || theme().border),
        ),
    }
}

/// A run of text set with the marker pen: a tinted ground behind it.
fn highlight_run(run: &'static str) -> AnyElement {
    text(run)
        .bg(move || crate::ui::tokens::warning().opacity(0.3))
        .into_element()
}

const LONG: &str = "NSH draws native views from one Rust tree: UIKit on iOS, AppKit on \
macOS, Android's views, GTK on Linux and the DOM on the web. Components run once and \
signals carry every change, so a list of ten thousand rows keeps its state by id while \
it scrolls. The same layout engine places every view, so a screen reads alike on a \
phone and a desktop, and the theme's tokens set its colors, radii and type.";

fn clamped(budget: Signal<u32>, expanded: Signal<bool>) -> impl IntoElement {
    view()
        .gap_1()
        .child(
            text(LONG)
                .text_sm()
                .test_id("clamped-text")
                .text_color(move || theme().foreground)
                .number_of_lines(move || if expanded.get() { 0 } else { budget.get() }),
        )
        .child(
            button::button_with(
                move || {
                    if expanded.get() {
                        "Show less"
                    } else {
                        "Show more"
                    }
                },
                button::ButtonVariant::Ghost,
                button::ButtonSize::Small,
                false,
                None,
                move || expanded.update(|e| *e = !*e),
            )
            .self_start(),
        )
}

pub(super) fn text_more_section() -> impl IntoElement {
    let stacked = signal(false);
    let bordered = signal(true);
    let failed = signal(true);
    let budget = signal(2_u32);
    let expanded = signal(false);
    layout::section(
        "Descriptions and markers",
        view()
            .flex_col()
            .gap_4()
            .child(text::label("Description list"))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_4()
                    .child(controls::switch_row("Stacked", stacked))
                    .child(controls::switch_row("Bordered", bordered)),
            )
            .child(description_list(stacked, bordered))
            .child(text::label("Markers"))
            .child(marker(Marker::Plain, None, "Plain status update"))
            .child(marker(Marker::Separator, None, "Unread messages"))
            .child(marker(Marker::Bordered, None, "Today"))
            .child(marker(
                Marker::Plain,
                Some(spinner(12.0).into_element()),
                "Alice is typing…",
            ))
            .child(marker(
                Marker::Separator,
                Some(text("🔒").text_xs().into_element()),
                "Messages are end-to-end encrypted",
            ))
            .child(when(failed, move || {
                view()
                    .flex_row()
                    .items_center()
                    .gap_2()
                    .child(marker(
                        Marker::Plain,
                        Some(
                            text("!")
                                .text_xs()
                                .text_color(move || theme().destructive)
                                .into_element(),
                        ),
                        "The message could not be sent.",
                    ))
                    .child(button::button_with(
                        "Retry",
                        button::ButtonVariant::Ghost,
                        button::ButtonSize::Small,
                        false,
                        None,
                        move || failed.set(false),
                    ))
            }))
            .child(when(
                move || !failed.get(),
                || marker(Marker::Plain, None, "Delivered"),
            ))
            .child(
                text("")
                    .text_sm()
                    .text_color(move || theme().foreground)
                    .child(text("Release on "))
                    .child(highlight_run("Friday"))
                    .child(text(", after the "))
                    .child(highlight_run("security review"))
                    .child(text(" signs off.")),
            )
            .child(text::label("Line budget"))
            .child(view().flex_row().gap_2().children([1_u32, 2, 4].map(|n| {
                button::choice_button(
                    format!("{n} lines"),
                    match n {
                        1 => "Budget 1 line",
                        2 => "Budget 2 lines",
                        _ => "Budget 4 lines",
                    },
                    move || budget.get() == n,
                    false,
                    move || budget.set(n),
                )
            })))
            .child(clamped(budget, expanded)),
    )
}
