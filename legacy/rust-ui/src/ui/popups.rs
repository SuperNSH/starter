use nsh_base::{
    OpenChangeReason, PopoverEvent, button as base_button, context_menu, hover_card, menu,
    menu_item, menu_separator, popover, submenu, theme, tooltip,
};
use nsh_core::element::StyleRefinement;
use nsh_core::prelude::*;

pub fn popup_surface(s: StyleRefinement) -> StyleRefinement {
    super::glass::paint(
        s.min_w(px(192.0))
            .p_1()
            .rounded_lg()
            .border_1()
            .border_color(move || theme().border)
            .shadow_lg(),
        super::glass::popover_ground,
    )
}

pub fn popup_backdrop(s: StyleRefinement) -> StyleRefinement {
    s.bg(crate::ui::tokens::backdrop())
}

fn popup_motion_class() -> &'static str {
    "transition-all duration-150 ease-out"
}

pub fn popup_trigger_frame(
    summary: impl Fn() -> String + 'static,
    chevron: bool,
) -> impl IntoElement {
    let touch = !is_desktop();
    view()
        .min_h(move || px(if touch { 44.0 } else { 36.0 }))
        .px_3()
        .py_2()
        .flex_row()
        .items_center()
        .gap_2()
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().input)
        .bg(move || theme().background)
        .transition_colors()
        .hover(|s| s.bg(move || theme().accent))
        .active(|s| s.bg(move || theme().accent))
        .focus(|s| {
            s.border_color(move || theme().ring)
                .outline(px(2.0))
                .outline_offset(px(2.0))
                .outline_color(move || theme().ring)
        })
        .child(
            text(summary)
                .flex_1()
                .text_sm()
                .number_of_lines(1)
                .text_color(move || theme().foreground),
        )
        .when(chevron, |v| {
            v.child(
                text("▾")
                    .text_xs()
                    .text_color(move || theme().muted_foreground),
            )
        })
}

pub fn menu_entry(
    label: impl IntoReactive<SharedString>,
    on_select: impl Fn() + 'static,
) -> impl IntoElement {
    menu_item()
        .on_select(on_select)
        .px_2()
        .py_1p5()
        .rounded_sm()
        .transition_colors()
        .hover(|s| s.bg(move || theme().accent))
        .active(|s| s.bg(move || theme().accent))
        .focus(|s| s.bg(move || theme().accent))
        .disabled_style(|s| s.opacity(0.5))
        .child(
            text(label)
                .text_sm()
                .text_color(move || theme().popover_foreground),
        )
}

pub fn destructive_menu_entry(
    label: impl IntoReactive<SharedString>,
    on_select: impl Fn() + 'static,
) -> impl IntoElement {
    menu_item()
        .on_select(on_select)
        .px_2()
        .py_1p5()
        .rounded_sm()
        .transition_colors()
        .hover(|s| s.bg(move || theme().destructive))
        .active(|s| s.bg(move || theme().destructive))
        .focus(|s| s.bg(move || theme().destructive))
        .disabled_style(|s| s.opacity(0.5))
        .child(
            text(label)
                .text_sm()
                .text_color(crate::ui::tokens::destructive_foreground),
        )
}

pub fn checkable_menu_entry(
    label: impl IntoReactive<SharedString>,
    checked: Signal<bool>,
    on_change: impl Fn(bool) + 'static,
) -> impl IntoElement {
    menu_item()
        .checked(move || Some(checked.get()))
        .close_on_select(false)
        .on_select(move || on_change(!checked.get_untracked()))
        .px_2()
        .py_1p5()
        .rounded_sm()
        .transition_colors()
        .hover(|s| s.bg(move || theme().accent))
        .active(|s| s.bg(move || theme().accent))
        .focus(|s| s.bg(move || theme().accent))
        .indicator(
            text("✓")
                .text_xs()
                .text_color(move || theme().popover_foreground),
        )
        .child(
            text(label)
                .text_sm()
                .text_color(move || theme().popover_foreground),
        )
}

pub fn menu_divider() -> impl IntoElement {
    menu_separator()
        .h(px(1.0))
        .my_1()
        .bg(move || theme().border)
}

pub fn submenu_of(
    label: &'static str,
    items: impl IntoIterator<Item = SubmenuEntry>,
) -> impl IntoElement {
    submenu()
        .trigger(menu_entry(label, || ()))
        .children(items.into_iter().map(|entry| {
            let select = entry.on_select;
            let label = entry.label;
            if entry.destructive {
                destructive_menu_entry(label, select).into_element()
            } else {
                menu_entry(label, select).into_element()
            }
        }))
}

pub struct SubmenuEntry {
    pub label: &'static str,
    pub on_select: fn(),
    pub destructive: bool,
}

pub fn dropdown_menu(
    trigger_label: impl IntoReactive<SharedString>,
    items: impl IntoIterator<Item = impl IntoElement>,
) -> impl IntoElement {
    menu()
        .offset(px(4.0))
        .popup_style(popup_surface)
        .popup_class(popup_motion_class())
        .popup_starting_class("opacity-0 scale-95")
        .popup_ending_class("opacity-0 scale-95")
        .backdrop_style(popup_backdrop)
        .trigger(
            base_button()
                .on_press(|| ())
                .min_h(move || px(if is_desktop() { 36.0 } else { 44.0 }))
                .px_4()
                .flex_row()
                .items_center()
                .justify_center()
                .gap_1()
                .rounded(move || theme().radius)
                .border_1()
                .border_color(move || theme().input)
                .bg(move || theme().background)
                .transition_colors()
                .hover(|s| s.bg(move || theme().accent))
                .active(|s| s.opacity(0.8))
                .focus(|s| {
                    s.outline(px(2.0))
                        .outline_offset(px(2.0))
                        .outline_color(move || theme().ring)
                })
                .child(
                    text(trigger_label.into_reactive())
                        .text_sm()
                        .font_weight(FontWeight::MEDIUM)
                        .text_color(move || theme().foreground),
                ),
        )
        .children(items)
}

pub fn context_menu_of(
    anchored: impl IntoElement,
    items: impl IntoIterator<Item = impl IntoElement>,
) -> impl IntoElement {
    context_menu()
        .popup_style(popup_surface)
        .popup_class(popup_motion_class())
        .popup_starting_class("opacity-0 scale-95")
        .popup_ending_class("opacity-0 scale-95")
        .backdrop_style(popup_backdrop)
        .trigger(anchored)
        .children(items)
}

pub fn popover_of(
    trigger: impl IntoElement,
    content: impl IntoElement,
    on_open_change: impl Fn(bool) + 'static,
) -> impl IntoElement {
    popover()
        .offset(px(6.0))
        .margin(px(8.0))
        .popup_style(popup_surface)
        .popup_class(popup_motion_class())
        .popup_starting_class("opacity-0 scale-95")
        .popup_ending_class("opacity-0 scale-95")
        .on_open_change(move |e: &PopoverEvent| {
            if let PopoverEvent::OpenChange(open, _) = e {
                on_open_change(*open);
            }
        })
        .trigger(trigger)
        .child(content)
}

pub fn hover_card_of(trigger: impl IntoElement, content: impl IntoElement) -> impl IntoElement {
    hover_card()
        .offset(px(6.0))
        .margin(px(8.0))
        .popup_style(popup_surface)
        .popup_class(popup_motion_class())
        .popup_starting_class("opacity-0 scale-95")
        .popup_ending_class("opacity-0 scale-95")
        .trigger(trigger)
        .child(content)
}

pub fn tooltip_of(hint: impl IntoReactive<SharedString>) -> nsh_base::TooltipElement {
    tooltip()
        .offset(px(6.0))
        .starting_class("opacity-0 scale-95")
        .ending_class("opacity-0 scale-95")
        .child(
            view()
                .max_w(px(240.0))
                .px_3()
                .py_1p5()
                .rounded_md()
                .bg(move || theme().popover)
                .border_1()
                .border_color(move || theme().border)
                .shadow_md()
                .child(
                    text(hint)
                        .text_xs()
                        .text_color(move || theme().popover_foreground),
                ),
        )
}

pub fn was_cancelled(reason: &OpenChangeReason) -> bool {
    matches!(
        reason,
        OpenChangeReason::Cancel | OpenChangeReason::PressOutside | OpenChangeReason::BackdropPress
    )
}
