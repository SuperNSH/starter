use nsh_base::theme;
use nsh_core::element::AccessibilityRole;
use nsh_core::prelude::*;

use crate::shell::{desktop, status};
use crate::store::{errors, nav};
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    layout,
};

fn clearance() -> f32 {
    let bar = if desktop() {
        status::HEIGHT
    } else if nav::current().parent().is_some() {
        0.0
    } else {
        layout::tab_bar_room()
    };
    bar + safe_area().bottom.0 + 12.0
}

pub fn error_surface() -> impl IntoElement {
    let errors = errors::errors();
    view()
        .absolute()
        .bottom(move || px(clearance()))
        .left_0()
        .right_0()
        .child(when(
            move || errors.with(|queue| !queue.0.is_empty()),
            move || {
                view().px_4().child(
                    view()
                        .role(AccessibilityRole::Alert)
                        .w_full()
                        .flex_row()
                        .items_start()
                        .gap_3()
                        .p_4()
                        .rounded_lg()
                        .border_1()
                        .border_color(move || theme().destructive)
                        .bg(move || theme().card)
                        .shadow_sm()
                        .child(
                            view()
                                .flex_1()
                                .gap_1()
                                .child(
                                    text(move || {
                                        errors.with(|queue| {
                                            queue
                                                .0
                                                .last()
                                                .map(|e| e.message.clone())
                                                .unwrap_or_default()
                                        })
                                    })
                                    .text_sm()
                                    .text_color(move || theme().foreground),
                                )
                                .child(
                                    text(move || {
                                        errors.with(|queue| match queue.0.last() {
                                            None => String::new(),
                                            Some(error) => match (&error.detail, queue.0.len() - 1)
                                            {
                                                (Some(detail), _) => {
                                                    format!("{} · {}", error.code, detail)
                                                }
                                                (None, 0) => error.code.to_string(),
                                                (None, n) => {
                                                    format!("{} · {} earlier", error.code, n)
                                                }
                                            },
                                        })
                                    })
                                    .text_xs()
                                    .text_color(move || theme().muted_foreground),
                                ),
                        )
                        .child(
                            button_with(
                                "Dismiss",
                                ButtonVariant::Secondary,
                                ButtonSize::Small,
                                false,
                                Some("Dismiss"),
                                move || {
                                    let id = errors.with_untracked(|queue| {
                                        queue.0.last().map(|error| error.id)
                                    });
                                    if let Some(id) = id {
                                        errors::dismiss_error(id);
                                    }
                                },
                            )
                            .self_center(),
                        ),
                )
            },
        ))
}
