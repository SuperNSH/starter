//! The `Dialog` and `AlertDialog` sections: a rename flow in a dialog the
//! app styles, and the system's alerts answering a real destructive flow.

use super::{
    ButtonVariant, Said, caption, overlay_button, overlay_switch, said_line, scrim, status_line,
    text_field, tr,
};
use crate::store::locale;
use nsh_base::{alert_dialog, dialog, theme};
use nsh_core::prelude::*;

/// A dialog card's shared geometry: centered over the scrim, above it,
/// leaving the corners to the scrim.
fn dialog_layer(card: impl IntoElement) -> impl IntoElement {
    view()
        .absolute()
        .inset_0()
        .flex_col()
        .items_center()
        .justify_center()
        .p_4()
        .pointer_events(PointerEvents::BoxNone)
        .child(
            view()
                .w_full()
                .max_w(px(360.0))
                .flex_col()
                .gap_4()
                .p_5()
                .rounded(move || theme().radius)
                .border_1()
                .border_color(move || theme().border)
                .bg(move || theme().popover)
                .shadow_lg()
                .child(card),
        )
}

/// The scrim a custom dialog draws itself; pressing it asks to close.
fn dialog_backdrop(on_press: impl Fn() + 'static) -> impl IntoElement {
    view()
        .absolute()
        .inset_0()
        .style_with(scrim)
        .label("Dismiss")
        .focusable(false)
        .on_press(on_press)
}

/// `Dialog`: a rename flow — a trigger, a focused decision with a field,
/// `close_on_escape` as the decision it is, and the focus back on the
/// trigger when it closes.
pub(crate) fn dialog_section() -> impl IntoElement {
    let open = signal(false);
    let escape_closes = signal(true);
    let name = signal("release-notes.md".to_owned());
    let draft = signal(String::new());
    let status = signal(Said::of("overlays.status.closed"));
    let focus_note = signal(Said::of("overlays.dialog.focus_page"));
    let trigger_ref = element_ref();
    // Focus watches live while the page does, on whatever carries the ref.
    trigger_ref.on_focus_in(move || focus_note.set(Said::of("overlays.dialog.focus_trigger")));
    trigger_ref.on_focus_out(move || focus_note.set(Said::of("overlays.dialog.focus_elsewhere")));
    let open_dialog = move || {
        draft.set(name.get_untracked());
        open.set(true);
    };
    let close = move || {
        open.set(false);
        // The app restores focus to the trigger, where the task continues.
        trigger_ref.focus();
    };
    view()
        .flex_col()
        .gap_3()
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_3()
                .flex_wrap()
                .child(
                    overlay_button(
                        locale::text("overlays.dialog.open"),
                        ButtonVariant::Outline,
                        move || {
                            status.set(Said::of("overlays.status.opened"));
                            open_dialog();
                        },
                    )
                    .element_ref(&trigger_ref),
                )
                .child(
                    text(move || name.get())
                        .text_sm()
                        .font_family(crate::ui::text::mono_family)
                        .text_color(move || theme().muted_foreground),
                ),
        )
        .child(overlay_switch(
            "overlays.dialog.escape_closes",
            escape_closes,
        ))
        .child(caption(locale::text("overlays.dialog.note")))
        .child(said_line(status))
        .child(said_line(focus_note))
        .child(when(open, move || {
            let save = move || {
                name.set(draft.get_untracked());
                status.set(Said::with("overlays.dialog.renamed", draft.get_untracked()));
                close();
            };
            dialog()
                .animation(ModalAnimation::Fade)
                .close_on_escape(false)
                .close_on_backdrop_press(false)
                .close_on_swipe(false)
                .on_cancel(move || {
                    // Every attempt is reported; the flag decides.
                    if escape_closes.get_untracked() {
                        status.set(Said::of("overlays.dialog.closed_escape"));
                        close();
                    } else {
                        status.set(Said::of("overlays.dialog.escape_ignored"));
                    }
                })
                .child(dialog_backdrop({
                    move || {
                        status.set(Said::of("overlays.dialog.closed_scrim"));
                        close();
                    }
                }))
                .child(dialog_layer(
                    view()
                        .flex_col()
                        .gap_3()
                        .child(
                            text(locale::text("overlays.dialog.heading"))
                                .text_lg()
                                .font_weight(FontWeight::SEMIBOLD)
                                .text_color(move || theme().popover_foreground),
                        )
                        .child(
                            // The placeholder is fixed at build: the field is
                            // rebuilt when the language changes.
                            dynamic(move || {
                                text_field(draft, tr("overlays.dialog.placeholder"))
                                    .test_id("rename-field")
                            }),
                        )
                        .child(
                            view()
                                .flex_row()
                                .justify_end()
                                .gap_2()
                                .child(overlay_button(
                                    locale::text("overlays.cancel"),
                                    ButtonVariant::Ghost,
                                    {
                                        move || {
                                            status.set(Said::of("overlays.dialog.closed_cancel"));
                                            close();
                                        }
                                    },
                                ))
                                .child(overlay_button(
                                    locale::text("overlays.save"),
                                    ButtonVariant::Primary,
                                    save,
                                )),
                        ),
                ))
        }))
}

/// `AlertDialog`: the system's alert, from a real flow — deleting a local
/// draft is destructive and named, and the answer lands in data.
pub(crate) fn alert_section() -> impl IntoElement {
    let draft_exists = signal(true);
    let last_answer = signal(Said::of("overlays.alert.none"));
    let ask = move |is_sheet: bool| {
        // The system draws the alert once: its text is read as it opens.
        let mut options = alert_dialog()
            .title(tr("overlays.alert.question"))
            .description(tr("overlays.alert.detail"))
            .cancel("cancel", tr("overlays.cancel"));
        options = if is_sheet {
            options
                .action("duplicate", tr("overlays.alert.duplicate"))
                .destructive("delete", tr("overlays.alert.delete"))
                .action_sheet()
        } else {
            options.destructive("delete", tr("overlays.alert.delete"))
        };
        spawn(async move {
            match options.show().await {
                Ok(result) => match result.action.as_deref() {
                    Some("delete") => {
                        draft_exists.set(false);
                        last_answer.set(Said::of("overlays.alert.deleted"));
                    }
                    Some("duplicate") => {
                        last_answer.set(Said::of("overlays.alert.duplicated"));
                    }
                    Some(_) => last_answer.set(Said::of("overlays.alert.kept")),
                    None => last_answer.set(Said::of("overlays.alert.dismissed")),
                },
                Err(err) => last_answer.set(Said::with("overlays.alert.failed", err.to_string())),
            }
        });
    };
    view()
        .flex_col()
        .gap_3()
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .gap_2()
                .child(
                    overlay_button(
                        locale::text("overlays.alert.open"),
                        ButtonVariant::Destructive,
                        move || ask(false),
                    )
                    .disabled_style(|s| s.opacity(0.4))
                    .disabled(move || !draft_exists.get()),
                )
                .child(overlay_button(
                    locale::text("overlays.alert.share"),
                    ButtonVariant::Outline,
                    move || ask(true),
                )),
        )
        .child(caption(locale::text("overlays.alert.note")))
        .child(said_line(last_answer))
        .child(status_line(move || {
            if draft_exists.get() {
                tr("overlays.alert.draft_kept")
            } else {
                tr("overlays.alert.draft_deleted")
            }
        }))
}
