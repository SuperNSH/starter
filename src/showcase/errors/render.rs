use nsh_base::theme;
use nsh_core::prelude::*;

use super::log::Log;
use crate::store::locale;
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    layout, text,
};

pub fn render_trigger(broken: Signal<bool>) -> impl IntoElement {
    view()
        .gap_3()
        .child(text::muted(move || {
            assert!(
                !broken.get(),
                "the page's layout read a section that does not exist"
            );
            locale::text("errors.render.ok")()
        }))
        .child(view().flex_row().child(button_with(
            locale::text("errors.render.break"),
            ButtonVariant::Danger,
            ButtonSize::Medium,
            false,
            None,
            move || broken.set(true),
        )))
}

pub fn guarded(
    log: Log,
    broken: Signal<bool>,
    page: impl Fn() -> AnyElement + 'static,
) -> impl IntoElement {
    catch_error(page, move |error, reset| {
        log.record("render", error.message.clone(), "Render error page");
        error_page(error.to_string(), move || {
            broken.set(false);
            reset.reset();
        })
    })
}

fn error_page(why: String, reload: impl Fn() + 'static) -> impl IntoElement {
    view().flex_1().items_center().justify_center().p_8().child(
        layout::card()
            .test_id("errors-render-page")
            .role(AccessibilityRole::Alert)
            .max_w(px(480.0))
            .items_center()
            .gap_3()
            .child(
                text(locale::text("errors.render.failed"))
                    .text_lg()
                    .font_weight(FontWeight::SEMIBOLD)
                    .text_color(move || theme().destructive),
            )
            .child(text::muted(why))
            .child(button_with(
                locale::text("errors.render.reload"),
                ButtonVariant::Primary,
                ButtonSize::Medium,
                false,
                None,
                reload,
            )),
    )
}
