//! The code editor on a large text: ten thousand lines, soft wrap on or
//! off, the caret's line and column, and Go to line.

use nsh_base::{Editor, EditorApi, EditorSelection, editor};

use super::*;

const LINES: u32 = 10_000;

/// A Rust-looking text of `lines` lines, the same every time.
pub(super) fn large_text(lines: u32) -> String {
    let mut out = String::with_capacity(lines as usize * 40);
    for n in 1..=lines {
        let line = match n % 5 {
            1 => format!("fn step_{n}(input: u64) -> u64 {{"),
            2 => format!("    let scaled = input.wrapping_mul({n});"),
            3 => "    // A comment long enough to wrap when soft wrap is on and the editor is narrow.".to_owned(),
            4 => "    scaled ^ (scaled >> 7)".to_owned(),
            _ => "}".to_owned(),
        };
        out.push_str(&line);
        if n < lines {
            out.push('\n');
        }
    }
    out
}

/// The line a "go to line" entry names, from 1, as the editor's index
/// from 0: `None` for anything but a line of a text of `count` lines.
pub(super) fn target_line(entry: &str, count: u32) -> Option<u32> {
    let line: u32 = entry.trim().parse().ok()?;
    (1..=count).contains(&line).then(|| line - 1)
}

pub(super) fn code_editor_section() -> impl IntoElement {
    let value = signal(SharedString::from(large_text(LINES)));
    let wrap = signal(false);
    let caret = signal((0_u32, 0_u32));
    let entry = signal(String::new());
    let note = signal(None::<String>);
    let api = component_ref::<Editor>();
    let go = move || match target_line(&entry.get_untracked(), LINES) {
        Some(line) => {
            if let Some(api) = api.api::<EditorApi>() {
                api.go_to_line(line);
            }
            note.set(None);
        }
        None => note.set(Some(format!(
            "No line {} in 1 to {LINES}",
            entry.get_untracked().trim()
        ))),
    };
    layout::section(
        "Code editor",
        view()
            .flex_col()
            .gap_3()
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_2()
                    .child(
                        view()
                            .w(px(140.0))
                            .child(field::numeric_field(entry, "Line").test_id("editor-line")),
                    )
                    .child(button::button_with(
                        "Go to line",
                        button::ButtonVariant::Outline,
                        button::ButtonSize::Small,
                        false,
                        None,
                        go,
                    ))
                    .child(view().flex_1())
                    .child(controls::switch_row("Soft wrap", wrap)),
            )
            .child(
                view().h(px(320.0)).child(
                    editor()
                        .component_ref(&api)
                        .accessibility_label("Large text")
                        .value(move || Some(value.get()))
                        .on_change(move |next: &SharedString| value.set(next.clone()))
                        .on_selection_change(move |selections: &Vec<EditorSelection>| {
                            if let Some(head) = selections.first().map(|s| s.head) {
                                caret.set((head.line, head.column));
                            }
                        })
                        .language("rust")
                        .line_numbers(true)
                        .soft_wrap(move || wrap.get())
                        .font_size(px(13.0))
                        .flex_1()
                        .rounded(move || theme().radius)
                        .border_1()
                        .border_color(move || theme().border)
                        .bg(move || theme().card)
                        .text_color(move || theme().card_foreground),
                ),
            )
            .child(text::muted(move || {
                let (line, column) = caret.get();
                let lines = value.with(|v| v.lines().count());
                match note.get() {
                    Some(note) => note,
                    None => format!("Ln {}, Col {} · {lines} lines", line + 1, column + 1),
                }
            })),
    )
}

#[cfg(test)]
mod tests {
    use super::{large_text, target_line};

    #[test]
    fn the_large_text_has_its_lines() {
        assert_eq!(large_text(10_000).lines().count(), 10_000);
        assert!(large_text(3).starts_with("fn step_1("));
    }

    #[test]
    fn go_to_line_takes_a_line_of_the_text_only() {
        assert_eq!(target_line(" 42 ", 100), Some(41));
        assert_eq!(target_line("1", 100), Some(0));
        assert_eq!(target_line("0", 100), None);
        assert_eq!(target_line("101", 100), None);
        assert_eq!(target_line("x", 100), None);
    }
}
