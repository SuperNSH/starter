//! Keyboard keys and tags: the Kbd mark for shortcuts (default and
//! outlined) and tags in every tone, outlined, rounded and square.

use crate::store::locale::text as tr;

use super::*;

/// A tone of a tag or an alert: its strong color.
#[derive(Clone, Copy, PartialEq)]
pub(super) enum Tone {
    Default,
    Secondary,
    Danger,
    Success,
    Warning,
    Info,
}

/// Each tone and the key of its tag's label.
pub(super) const TONES: [(Tone, &str); 6] = [
    (Tone::Default, "gallery.keys_tags.tag"),
    (Tone::Secondary, "gallery.keys_tags.secondary"),
    (Tone::Danger, "gallery.keys_tags.danger"),
    (Tone::Success, "gallery.keys_tags.success"),
    (Tone::Warning, "gallery.keys_tags.warning"),
    (Tone::Info, "gallery.keys_tags.info"),
];

impl Tone {
    pub(super) fn color(self) -> AdaptiveColor {
        match self {
            Tone::Default => theme().primary,
            Tone::Secondary => theme().muted_foreground,
            Tone::Danger => theme().destructive,
            Tone::Success => crate::ui::tokens::success(),
            Tone::Warning => crate::ui::tokens::warning(),
            Tone::Info => crate::ui::tokens::info(),
        }
    }
}

/// A shortcut as the platform writes it: `cmd-shift-p` is ⌘⇧P on Apple
/// platforms and Ctrl+Shift+P elsewhere.
pub(super) fn kbd_label(keys: &str, apple: bool) -> String {
    let parts: Vec<&str> = match keys.strip_suffix("--") {
        Some(head) => {
            let mut head: Vec<&str> = head.split('-').collect();
            head.push("-");
            head
        }
        None => keys.split('-').collect(),
    };
    let named = parts.iter().map(|part| {
        let lower = part.to_lowercase();
        let (mac, other) = match lower.as_str() {
            "cmd" => ("⌘", "Ctrl"),
            "ctrl" => ("⌃", "Ctrl"),
            "shift" => ("⇧", "Shift"),
            "alt" => ("⌥", "Alt"),
            "escape" => ("Esc", "Esc"),
            "backspace" => ("⌫", "Backspace"),
            "enter" => ("↩", "Enter"),
            _ => ("", ""),
        };
        match (mac.is_empty(), apple) {
            (false, true) => mac.to_owned(),
            (false, false) => other.to_owned(),
            (true, _) => part.to_uppercase(),
        }
    });
    let named: Vec<String> = named.collect();
    if apple {
        named.concat()
    } else {
        named.join("+")
    }
}

/// A key or shortcut in a small keycap; `outlined` draws only its edge.
pub(super) fn kbd(keys: &'static str, outlined: bool) -> impl IntoElement {
    let apple = matches!(
        os(),
        nsh_core::platform::Os::MacOs | nsh_core::platform::Os::Ios
    );
    let cap = view()
        .self_start()
        .px_1p5()
        .py_0p5()
        .rounded_sm()
        .border_1()
        .border_color(move || theme().border);
    let cap = if outlined {
        cap
    } else {
        cap.bg(move || theme().muted)
    };
    cap.child(
        text(kbd_label(keys, apple))
            .text_xs()
            .font_family(text::mono_family)
            .text_color(move || theme().muted_foreground),
    )
}

/// The corner of a tag.
#[derive(Clone, Copy)]
enum Corner {
    Default,
    Rounded,
    Square,
}

fn tag(label: &'static str, tone: Tone, outline: bool, corner: Corner) -> impl IntoElement {
    let base = view()
        .self_start()
        .px_2()
        .py_0p5()
        .border_1()
        .border_color(move || tone.color().opacity(if outline { 1.0 } else { 0.2 }));
    let base = match corner {
        Corner::Default => base.rounded_md(),
        Corner::Rounded => base.rounded_full(),
        Corner::Square => base.rounded(px(0.0)),
    };
    let base = if outline {
        base
    } else {
        base.bg(move || tone.color().opacity(0.12))
    };
    base.child(
        text(tr(label))
            .text_xs()
            .font_weight(FontWeight::MEDIUM)
            .text_color(move || tone.color()),
    )
}

fn tag_row(title: &'static str, outline: bool, corner: Corner) -> impl IntoElement {
    view().gap_1p5().child(text::label(tr(title))).child(
        view()
            .flex_row()
            .flex_wrap()
            .gap_2()
            .children(TONES.map(|(tone, label)| tag(label, tone, outline, corner))),
    )
}

/// A tag in a chart color: tags carry categories, not only states.
fn color_tag(label: &'static str, color: fn() -> AdaptiveColor) -> impl IntoElement {
    view()
        .self_start()
        .px_2()
        .py_0p5()
        .rounded_md()
        .bg(move || color().opacity(0.15))
        .child(
            text(tr(label))
                .text_xs()
                .font_weight(FontWeight::MEDIUM)
                .text_color(color),
        )
}

pub(super) fn keys_tags_section() -> impl IntoElement {
    const KEYS: [&str; 7] = [
        "cmd-shift-p",
        "cmd-ctrl-t",
        "cmd--",
        "cmd-+",
        "escape",
        "backspace",
        "enter",
    ];
    layout::section(
        tr("gallery.keys_tags.title"),
        view()
            .flex_col()
            .gap_4()
            .child(text::label(tr("gallery.keys_tags.kbd")))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .test_id("kbd-default")
                    .children(KEYS.map(|keys| kbd(keys, false))),
            )
            .child(text::muted(tr("gallery.keys_tags.outlined_note")))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .test_id("kbd-outlined")
                    .children(["cmd-shift-p", "cmd-ctrl-t", "enter"].map(|keys| kbd(keys, true))),
            )
            .child(tag_row("gallery.keys_tags.tags", false, Corner::Default))
            .child(tag_row("gallery.keys_tags.outline", true, Corner::Default))
            .child(tag_row("gallery.keys_tags.rounded", false, Corner::Rounded))
            .child(tag_row("gallery.keys_tags.square", false, Corner::Square))
            .child(
                view()
                    .gap_1p5()
                    .child(text::label(tr("gallery.keys_tags.colors")))
                    .child(
                        view()
                            .flex_row()
                            .flex_wrap()
                            .gap_2()
                            .child(color_tag("gallery.keys_tags.design", || theme().chart_1))
                            .child(color_tag("gallery.keys_tags.research", || theme().chart_2))
                            .child(color_tag("gallery.keys_tags.platform", || theme().chart_3))
                            .child(color_tag("gallery.keys_tags.growth", || theme().chart_4))
                            .child(color_tag("gallery.keys_tags.support", || theme().chart_5)),
                    ),
            ),
    )
}

#[cfg(test)]
mod tests {
    use super::kbd_label;

    #[test]
    fn shortcuts_read_as_the_platform_writes_them() {
        assert_eq!(kbd_label("cmd-shift-p", true), "⌘⇧P");
        assert_eq!(kbd_label("cmd-shift-p", false), "Ctrl+Shift+P");
        assert_eq!(kbd_label("cmd--", true), "⌘-");
        assert_eq!(kbd_label("cmd-+", false), "Ctrl++");
        assert_eq!(kbd_label("escape", true), "Esc");
        assert_eq!(kbd_label("enter", false), "Enter");
    }
}
