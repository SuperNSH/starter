use super::{
    code_sections, dialog_section, dock_section, hovering, menus, panels, sheet_section, toasts,
};
use crate::store::locale;
use crate::ui::button as ui_button;
use crate::ui::controls as ui_controls;
use crate::ui::field as ui_field;
use crate::ui::popups as ui_popups;
use nsh_base::ButtonElement;
use nsh_base::theme;
use nsh_core::{element::StyleRefinement, prelude::*};
use rust_i18n::t;

#[derive(Clone, PartialEq)]
pub(crate) struct Said {
    key: &'static str,
    value: Value,
}

#[derive(Clone, PartialEq)]
enum Value {
    None,
    Text(String),
    Key(&'static str),
}

impl Said {
    pub(crate) fn of(key: &'static str) -> Self {
        Self {
            key,
            value: Value::None,
        }
    }

    pub(crate) fn with(key: &'static str, text: impl Into<String>) -> Self {
        Self {
            key,
            value: Value::Text(text.into()),
        }
    }

    pub(crate) fn keyed(key: &'static str, value: &'static str) -> Self {
        Self {
            key,
            value: Value::Key(value),
        }
    }

    pub(crate) fn read(&self) -> String {
        locale::app_locale();
        let value = match &self.value {
            Value::None => String::new(),
            Value::Text(text) => text.clone(),
            Value::Key(key) => t!(*key).to_string(),
        };
        t!(self.key, v = value).to_string()
    }
}

pub(crate) fn said_line(said: Signal<Said>) -> impl IntoElement {
    status_line(move || said.get().read())
}

pub(crate) fn tr(key: &'static str) -> String {
    locale::text(key)()
}

pub(crate) fn overlay_button(
    label: impl IntoReactive<SharedString>,
    variant: ButtonVariant,
    on_press: impl Fn() + 'static,
) -> ButtonElement {
    ui_button::button_with(
        label,
        match variant {
            ButtonVariant::Primary => ui_button::ButtonVariant::Primary,
            ButtonVariant::Outline => ui_button::ButtonVariant::Outline,
            ButtonVariant::Ghost => ui_button::ButtonVariant::Ghost,
            ButtonVariant::Destructive => ui_button::ButtonVariant::Danger,
        },
        ui_button::ButtonSize::Medium,
        false,
        None,
        on_press,
    )
}

#[derive(Clone, Copy, PartialEq)]
pub(crate) enum ButtonVariant {
    Primary,
    Outline,
    Ghost,
    Destructive,
}

pub(crate) fn overlay_switch(key: &'static str, on: Signal<bool>) -> impl IntoElement {
    let name = t!(key, locale = "en").to_string();
    ui_controls::switch_row_with(locale::text(key), on, move |next| on.set(next), name)
}

pub(crate) fn text_field(value: Signal<String>, placeholder: impl Into<String>) -> nsh_base::Input {
    ui_field::text_field(value, placeholder)
}

pub(crate) fn popup_surface(s: StyleRefinement) -> StyleRefinement {
    ui_popups::popup_surface(s)
}

pub(crate) fn scrim(s: StyleRefinement) -> StyleRefinement {
    ui_popups::popup_backdrop(s)
}

pub(crate) fn caption(note: impl IntoReactive<SharedString> + 'static) -> impl IntoElement {
    text(note)
        .text_xs()
        .text_color(move || theme().muted_foreground)
}

fn framed(title: &'static str, flow: impl IntoElement) -> impl IntoElement {
    view()
        .gap_2()
        .child(crate::ui::text::section_title(locale::text(title)))
        .child(crate::ui::layout::card().child(flow))
}

pub(crate) fn status_line(value: impl Fn() -> String + 'static) -> impl IntoElement {
    text(value)
        .text_xs()
        .font_family(crate::ui::text::mono_family)
        .text_color(move || theme().muted_foreground)
}

pub(crate) fn shortcut(keys: &'static str) -> impl IntoElement {
    text(keys)
        .text_xs()
        .font_family(crate::ui::text::mono_family)
        .text_color(move || theme().muted_foreground)
}

pub fn overlays_page() -> impl IntoElement {
    view().flex_1().bg(move || theme().background).child(
        crate::ui::layout::page_scroll(0.0).child(
            view().w_full().flex_col().child(
                crate::ui::layout::page_body()
                    .max_w(px(720.0))
                    .child(crate::ui::text::page_intro(
                        locale::text("overlays.title"),
                        locale::text("overlays.intro"),
                    ))
                    .child(framed(
                        "overlays.dialog.title",
                        dialog_section::dialog_section(),
                    ))
                    .child(framed(
                        "overlays.alert.title",
                        dialog_section::alert_section(),
                    ))
                    .child(framed(
                        "overlays.sheet.title",
                        sheet_section::sheet_section(),
                    ))
                    .child(framed("overlays.popover.title", menus::popover_section()))
                    .child(framed("overlays.menu.title", menus::menu_section()))
                    .child(framed(
                        "overlays.context.title",
                        menus::context_menu_section(),
                    ))
                    .child(framed(
                        "overlays.hover.title",
                        hovering::hover_card_section(),
                    ))
                    .child(framed(
                        "overlays.tooltip.title",
                        hovering::tooltip_section(),
                    ))
                    .child(framed("overlays.toasts.title", toasts::toasts_area()))
                    .child(framed("overlays.dock.title", dock_section::dock_section()))
                    .child(framed("overlays.panels.title", panels::panels_section()))
                    .child(framed(
                        "overlays.editor.title",
                        code_sections::editor_section(),
                    ))
                    .child(framed("overlays.diff.title", code_sections::diff_section()))
                    .child(framed(
                        "overlays.text_view.title",
                        code_sections::text_section(),
                    )),
            ),
        ),
    )
}

#[component]
pub fn OverlaysTestRoot() -> impl IntoElement {
    overlays_page()
}
