use nsh_base::theme;
use nsh_core::prelude::*;

use crate::ui::text;

pub fn card() -> nsh_core::element::View {
    view()
        .w_full()
        .flex_col()
        .gap_3()
        .rounded_lg()
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().card)
        .p_4()
        .text_color(move || theme().card_foreground)
}

pub fn section(
    title: impl IntoReactive<SharedString>,
    content: impl IntoElement,
) -> impl IntoElement {
    view()
        .flex_col()
        .gap_2()
        .child(text::section_title(title))
        .child(content)
}

#[derive(Clone, Copy, PartialEq, Default)]
pub enum BadgeTone {
    #[default]
    Neutral,
    Primary,
    Success,
    Warning,
    Info,
    Danger,
}

type ToneColor = fn() -> AdaptiveColor;

fn neutral_bg() -> AdaptiveColor {
    theme().muted
}

fn neutral_fg() -> AdaptiveColor {
    theme().muted_foreground
}

fn primary_bg() -> AdaptiveColor {
    theme().primary
}

fn primary_fg() -> AdaptiveColor {
    theme().primary_foreground
}

fn danger_bg() -> AdaptiveColor {
    theme().destructive
}

pub fn badge(label: impl IntoReactive<SharedString>, tone: BadgeTone) -> impl IntoElement {
    let (bg, fg): (ToneColor, ToneColor) = match tone {
        BadgeTone::Neutral => (neutral_bg, neutral_fg),
        BadgeTone::Primary => (primary_bg, primary_fg),
        BadgeTone::Success => (
            crate::ui::tokens::success,
            crate::ui::tokens::success_foreground,
        ),
        BadgeTone::Warning => (
            crate::ui::tokens::warning,
            crate::ui::tokens::warning_foreground,
        ),
        BadgeTone::Info => (crate::ui::tokens::info, crate::ui::tokens::info_foreground),
        BadgeTone::Danger => (danger_bg, crate::ui::tokens::destructive_foreground),
    };
    view()
        .self_start()
        .px_2()
        .py_0p5()
        .rounded_full()
        .bg(bg)
        .child(
            text(label.into_reactive())
                .text_xs()
                .font_weight(FontWeight::MEDIUM)
                .text_color(fg),
        )
}

pub fn skeleton() -> impl IntoElement {
    view()
        .w_full()
        .h_4()
        .rounded(move || theme().radius)
        .bg(move || theme().muted)
}

pub fn skeleton_of(height: f32) -> impl IntoElement {
    view()
        .w_full()
        .h(px(height))
        .rounded(move || theme().radius)
        .bg(move || theme().muted)
}

pub fn divider() -> impl IntoElement {
    view().w_full().h(px(1.0)).bg(move || theme().border)
}

pub fn page_body() -> nsh_core::element::View {
    view()
        .w_full()
        .flex_col()
        .gap_6()
        .p_4()
        .pt(px(page_top()))
        .pb(move || page_bottom(24.0))
        .text_color(move || theme().foreground)
}

pub fn page_top() -> f32 {
    if os() == nsh_core::platform::Os::Ios && !is_desktop() {
        0.0
    } else {
        16.0
    }
}

pub fn tab_bar_room() -> f32 {
    use nsh_core::platform::Os;
    if is_desktop() {
        return 0.0;
    }
    match os() {
        Os::Ios => 64.0,
        Os::Android => 72.0,
        _ => 0.0,
    }
}

pub fn page_scroll(top: f32) -> nsh_core::element::Scroll {
    scroll()
        .flex_1()
        .content_inset(nsh_core::EdgeInsets {
            top: px(top),
            ..nsh_core::EdgeInsets::default()
        })
        .bounces(page_bounces())
}

pub fn page_bottom(gap: f32) -> nsh_core::Points {
    px(gap + bottom_room())
}

fn bottom_room() -> f32 {
    use nsh_core::platform::Os;
    if os() == Os::Ios {
        tab_bar_room()
    } else {
        tab_bar_room() + safe_area().bottom.0
    }
}

pub fn page_bounces() -> bool {
    !is_desktop()
}

pub fn list_insets() -> impl Fn() -> nsh_core::EdgeInsets + 'static {
    || nsh_core::EdgeInsets {
        bottom: px(bottom_room()),
        ..nsh_core::EdgeInsets::default()
    }
}
