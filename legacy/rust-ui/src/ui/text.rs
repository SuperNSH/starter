use nsh_base::theme;
use nsh_core::prelude::*;

pub fn title(label: impl IntoReactive<SharedString>) -> impl IntoElement {
    text(label.into_reactive())
        .text_xl()
        .font_weight(FontWeight::SEMIBOLD)
        .text_color(move || theme().foreground)
}

pub fn section_title(label: impl IntoReactive<SharedString>) -> impl IntoElement {
    text(label.into_reactive())
        .text_base()
        .font_weight(FontWeight::SEMIBOLD)
        .text_color(move || theme().foreground)
}

pub fn body(label: impl IntoReactive<SharedString>) -> impl IntoElement {
    text(label.into_reactive())
        .text_sm()
        .text_color(move || theme().foreground)
}

pub fn muted(label: impl IntoReactive<SharedString>) -> impl IntoElement {
    text(label.into_reactive())
        .text_sm()
        .text_color(move || theme().muted_foreground)
}

pub fn label(label: impl IntoReactive<SharedString>) -> impl IntoElement {
    text(label.into_reactive())
        .text_xs()
        .font_weight(FontWeight::MEDIUM)
        .text_color(move || theme().foreground)
}

pub fn code(label: impl IntoReactive<SharedString>) -> impl IntoElement {
    text(label.into_reactive())
        .text_xs()
        .font_family(mono_family)
        .px_1()
        .rounded(move || theme().radius)
        .bg(move || theme().muted)
        .text_color(move || theme().foreground)
}

pub fn mono_family() -> SharedString {
    theme()
        .font_mono
        .clone()
        .unwrap_or_else(|| "monospace".into())
}

pub fn page_heading_shown() -> bool {
    use nsh_core::platform::Os;
    is_desktop() || !matches!(os(), Os::Ios | Os::Android)
}

pub fn page_heading(heading: impl IntoReactive<SharedString> + 'static) -> impl IntoElement {
    let heading = heading.into_reactive();
    when(page_heading_shown, move || {
        title(heading.clone()).into_element()
    })
}

pub fn page_intro(
    heading: impl IntoReactive<SharedString> + 'static,
    summary: impl IntoReactive<SharedString>,
) -> impl IntoElement {
    view()
        .gap_1()
        .child(page_heading(heading))
        .child(muted(summary))
}
