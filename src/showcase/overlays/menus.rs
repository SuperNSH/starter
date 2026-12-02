//! The anchored popups: `Popover` (a share panel), `Menu` (sections,
//! shortcuts, a checkable item and a submenu) and `ContextMenu` (a file
//! card's commands at the pointer or a held finger).

use super::{
    ButtonVariant, Said, caption, overlay_button, popup_surface, said_line, scrim, shortcut,
    status_line, text_field, tr,
};
use crate::store::locale;
use nsh_base::{
    MenuItemElement, MenuSeparatorElement, OpenChangeReason, PopoverEvent, context_menu, menu,
    menu_item, menu_separator, popover, submenu, theme,
};
use nsh_core::prelude::*;

/// A trigger the popup component owns the press of: the look of an
/// outline button, as a plain view, so the trigger's one toggle fires.
fn trigger_chip(label: &'static str, test_id: &'static str) -> impl IntoElement {
    let label = locale::text(label);
    view()
        .min_h_9()
        .px_4()
        .py_2()
        .flex_row()
        .items_center()
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().background)
        .transition_colors()
        .active(|s| s.bg(move || theme().accent))
        .test_id(test_id)
        .role(AccessibilityRole::Button)
        .child(
            text(label)
                .text_sm()
                .font_weight(FontWeight::MEDIUM)
                .text_color(move || theme().foreground),
        )
}

/// A styled menu row's shared geometry and states: label leading, hint
/// trailing, on one line.
fn menu_row(row: MenuItemElement) -> MenuItemElement {
    row.flex_row()
        .items_center()
        .justify_between()
        .gap_3()
        .px_2()
        .py_1p5()
        .rounded_sm()
        .hover(|s| s.bg(move || theme().accent))
        .active(|s| s.bg(move || theme().accent))
        .focus(|s| s.bg(move || theme().accent))
        .disabled_style(|s| s.opacity(0.5))
}

/// A styled separator.
fn separator() -> MenuSeparatorElement {
    menu_separator()
        .h(px(1.0))
        .my_1()
        .bg(move || theme().border)
}

/// A small section label inside a menu (the app arranges its items
/// freely; the label is one of its children).
fn group_label(label: &'static str) -> impl IntoElement {
    text(locale::text(label))
        .text_xs()
        .font_weight(FontWeight::SEMIBOLD)
        .px_3()
        .pt_2()
        .pb_1()
        .text_color(move || theme().muted_foreground)
}

/// A row's leading label.
fn row_label(label: &'static str) -> impl IntoElement {
    text(locale::text(label))
        .text_sm()
        .text_color(move || theme().popover_foreground)
}

/// The reason a popup changed, named for the status line.
fn reason_note(open: bool, reason: OpenChangeReason) -> Said {
    let why = match reason {
        OpenChangeReason::TriggerPress => "overlays.reason.trigger",
        OpenChangeReason::PressOutside => "overlays.reason.press_outside",
        OpenChangeReason::BackdropPress => "overlays.reason.scrim",
        OpenChangeReason::Cancel => "overlays.reason.escape",
        OpenChangeReason::Select => "overlays.reason.choice",
        OpenChangeReason::Hover => "overlays.reason.hover",
        OpenChangeReason::Focus => "overlays.reason.focus",
        OpenChangeReason::LongPress => "overlays.reason.long_press",
        OpenChangeReason::ContextMenu => "overlays.reason.context_menu",
        _ => "overlays.reason.app",
    };
    Said::keyed(
        if open {
            "overlays.popup.opened"
        } else {
            "overlays.popup.closed"
        },
        why,
    )
}

/// `Popover`: a share panel anchored to its button — a field, the people,
/// an invite — closing from the trigger, a press outside, Escape or back.
pub(crate) fn popover_section() -> impl IntoElement {
    #[derive(Clone, PartialEq)]
    struct Person {
        name: String,
        role: &'static str,
    }
    let open = signal(false);
    let invite = signal(String::new());
    let people = signal(vec![
        Person {
            name: "Floyd Wang".to_owned(),
            role: "overlays.popover.owner",
        },
        Person {
            name: "Mira Chen".to_owned(),
            role: "overlays.popover.can_edit",
        },
    ]);
    let status = signal(Said::of("overlays.status.closed"));
    let copied = signal(false);
    view()
        .flex_col()
        .gap_3()
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_2()
                .child(overlay_button(
                    locale::text("overlays.popover.copy"),
                    ButtonVariant::Outline,
                    move || {
                        copied.set(true);
                    },
                ))
                .child(
                    text(move || {
                        if copied.get() {
                            tr("overlays.popover.copied")
                        } else {
                            tr("overlays.popover.hint")
                        }
                    })
                    .text_xs()
                    .text_color(move || theme().muted_foreground),
                ),
        )
        .child(
            popover()
                .open(move || Some(open.get()))
                .on_open_change(move |e: &PopoverEvent| {
                    if let PopoverEvent::OpenChange(next, reason) = e {
                        // Controlled: the app follows the request.
                        open.set(*next);
                        status.set(reason_note(*next, *reason));
                    }
                })
                .placement(Placement::Bottom)
                .align(Align::End)
                .offset(px(6.0))
                .margin(px(8.0))
                .popup_style(popup_surface)
                .trigger(trigger_chip("overlays.popover.share", "share-trigger"))
                .child(
                    view()
                        .w(px(300.0))
                        .flex_col()
                        .gap_3()
                        .p_3()
                        .child(
                            text(locale::text("overlays.popover.heading"))
                                .text_base()
                                .font_weight(FontWeight::SEMIBOLD)
                                .text_color(move || theme().popover_foreground),
                        )
                        .child(
                            view()
                                .flex_row()
                                .gap_2()
                                .child(
                                    // Rebuilt when the language changes, for
                                    // its placeholder.
                                    dynamic(move || {
                                        text_field(invite, tr("overlays.popover.placeholder"))
                                            .test_id("invite-field")
                                            .flex_1()
                                    }),
                                )
                                .child(
                                    overlay_button(
                                        locale::text("overlays.popover.invite"),
                                        ButtonVariant::Outline,
                                        move || {
                                            if invite.with(|v| v.contains('@')) {
                                                let email =
                                                    invite.get_untracked().trim().to_owned();
                                                // The list is keyed by name: one row per address.
                                                if people
                                                    .with(|p| p.iter().any(|x| x.name == email))
                                                {
                                                    status.set(Said::with(
                                                        "overlays.popover.already",
                                                        email,
                                                    ));
                                                    return;
                                                }
                                                people.update(|p| {
                                                    p.push(Person {
                                                        name: email.clone(),
                                                        role: "overlays.popover.can_view",
                                                    })
                                                });
                                                invite.set(String::new());
                                                status.set(Said::with(
                                                    "overlays.popover.invited",
                                                    email,
                                                ));
                                            }
                                        },
                                    )
                                    .disabled(move || !invite.with(|v| v.contains('@'))),
                                ),
                        )
                        .child(each(
                            people,
                            |person: &Person| person.name.clone(),
                            |person, _| {
                                view()
                                    .flex_row()
                                    .items_center()
                                    .justify_between()
                                    .px_2()
                                    .py_1()
                                    .child(
                                        text(move || person.get().name)
                                            .text_sm()
                                            .text_color(move || theme().popover_foreground),
                                    )
                                    .child(
                                        text(move || tr(person.get().role))
                                            .text_xs()
                                            .text_color(move || theme().muted_foreground),
                                    )
                            },
                        )),
                ),
        )
        .child(caption(locale::text("overlays.popover.note")))
        .child(said_line(status))
}

/// `Menu`: sections, shortcut hints, a checkable item and an Export
/// submenu (a cascading popup on the desktops, in place on phones).
pub(crate) fn menu_section() -> impl IntoElement {
    let line_numbers = signal(true);
    let last = signal(Said::of("overlays.menu.none"));
    view()
        .flex_col()
        .gap_3()
        .child(
            menu()
                .placement(Placement::Bottom)
                .align(Align::Start)
                .offset(px(4.0))
                .margin(px(8.0))
                .popup_style(popup_surface)
                .backdrop_style(scrim)
                .trigger(trigger_chip("overlays.menu.trigger", "actions-trigger"))
                .child(group_label("overlays.menu.document"))
                .child(
                    menu_row(
                        menu_item()
                            .accessibility_label("Rename")
                            .on_select(move || last.set(Said::of("overlays.menu.renamed"))),
                    )
                    .child(row_label("overlays.menu.rename"))
                    .child(shortcut("⌘R")),
                )
                .child(
                    menu_row(
                        menu_item()
                            .accessibility_label("Duplicate")
                            .on_select(move || last.set(Said::of("overlays.menu.duplicated"))),
                    )
                    .child(row_label("overlays.menu.duplicate")),
                )
                .child(
                    menu_row(
                        menu_item()
                            .accessibility_label("Show line numbers")
                            .checked(move || Some(line_numbers.get()))
                            .on_select(move || {
                                line_numbers.set(!line_numbers.get_untracked());
                                last.set(Said::of("overlays.menu.toggled"));
                            })
                            .indicator(
                                text("✓")
                                    .text_sm()
                                    .text_color(move || theme().primary)
                                    .opacity(
                                        move || {
                                            if line_numbers.get() { 1.0_f32 } else { 0.0_f32 }
                                        },
                                    ),
                            ),
                    )
                    .child(row_label("overlays.menu.line_numbers"))
                    .child(text(" ").text_sm()),
                )
                .child(separator())
                .child(group_label("overlays.menu.export"))
                .child(
                    submenu()
                        .offset(px(4.0))
                        .trigger(
                            menu_row(menu_item())
                                .child(row_label("overlays.menu.export_as"))
                                .child(shortcut("›")),
                        )
                        .back(menu_row(menu_item()).child(row_label("overlays.menu.back")))
                        .child(
                            menu_row(
                                menu_item()
                                    .accessibility_label("Export as Markdown")
                                    .on_select({
                                        move || {
                                            last.set(Said::with(
                                                "overlays.menu.exported",
                                                "Markdown",
                                            ))
                                        }
                                    }),
                            )
                            .child(
                                text("Markdown")
                                    .text_sm()
                                    .text_color(move || theme().popover_foreground),
                            ),
                        )
                        .child(
                            menu_row(menu_item().accessibility_label("Export as HTML").on_select(
                                move || last.set(Said::with("overlays.menu.exported", "HTML")),
                            ))
                            .child(
                                text("HTML")
                                    .text_sm()
                                    .text_color(move || theme().popover_foreground),
                            ),
                        ),
                )
                .child(separator())
                .child(
                    menu_row(
                        menu_item()
                            .accessibility_label("Delete")
                            .on_select(move || last.set(Said::of("overlays.menu.deleted"))),
                    )
                    .child(
                        text(locale::text("overlays.menu.delete"))
                            .text_sm()
                            .text_color(move || theme().destructive),
                    ),
                ),
        )
        .child(caption(locale::text("overlays.menu.note")))
        .child(said_line(last))
        .child(status_line(move || {
            if line_numbers.get() {
                tr("overlays.menu.lines_on")
            } else {
                tr("overlays.menu.lines_off")
            }
        }))
}

/// `ContextMenu`: commands for the object under the pointer or finger —
/// the secondary button on the desktops, a held finger on touch screens.
pub(crate) fn context_menu_section() -> impl IntoElement {
    let last = signal(Said::of("overlays.context.none"));
    view()
        .flex_col()
        .gap_3()
        .child(
            context_menu()
                .popup_style(popup_surface)
                .backdrop_style(scrim)
                .trigger(
                    view()
                        .w_full()
                        .flex_col()
                        .gap_1()
                        .p_4()
                        .rounded(move || theme().radius)
                        .border_1()
                        .border_color(move || theme().border)
                        .bg(move || theme().muted.opacity(0.4))
                        .test_id("file-card")
                        .child(
                            text("quarterly-report.md")
                                .text_sm()
                                .font_family(crate::ui::text::mono_family)
                                .text_color(move || theme().foreground),
                        )
                        .child(caption(locale::text("overlays.context.hint"))),
                )
                .child(
                    menu_row(
                        menu_item()
                            .accessibility_label("Copy")
                            .on_select(move || last.set(Said::of("overlays.context.copied"))),
                    )
                    .child(row_label("overlays.context.copy"))
                    .child(shortcut("⌘C")),
                )
                .child(
                    menu_row(
                        menu_item()
                            .accessibility_label("Move to archive")
                            .on_select(move || last.set(Said::of("overlays.context.archived"))),
                    )
                    .child(row_label("overlays.context.archive")),
                )
                .child(separator())
                .child(
                    menu_row(
                        menu_item().on_select(move || last.set(Said::of("overlays.menu.deleted"))),
                    )
                    .child(
                        text(locale::text("overlays.context.delete"))
                            .text_sm()
                            .text_color(move || theme().destructive),
                    ),
                ),
        )
        .child(caption(locale::text("overlays.context.note")))
        .child(said_line(last))
}
