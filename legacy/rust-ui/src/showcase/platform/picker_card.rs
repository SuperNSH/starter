use nsh_base::theme;
use nsh_core::{picker::PickRequest, prelude::*};

use rust_i18n::t;

use super::widgets::{action_button, hint, localized, panel};
use crate::store::locale;

#[component]
fn PickerCard() -> impl IntoElement {
    let picked = signal(None::<nsh_core::picker::PickedFile>);
    let owner = Owner::current();
    panel(
        "platform.picker.title",
        [
            action_button(
                "platform-picker-pick",
                localized("platform.picker.pick"),
                move || {
                    spawn(async move {
                        let files = pick_images(PickRequest::new(false, 1)).await;
                        if owner.is_live() {
                            picked.set(files.into_iter().next());
                        }
                    });
                },
            )
            .into_element(),
            text(move || {
                locale::app_locale();
                picked
                    .with(|file| {
                        file.as_ref()
                            .map(|file| format!("{} · {}", file.name, file.mime))
                    })
                    .unwrap_or_else(|| t!("platform.picker.none").to_string())
            })
            .text_sm()
            .tabular_nums()
            .text_color(move || theme().muted_foreground)
            .into_element(),
            hint("platform.picker.hint"),
        ],
    )
}

pub(crate) fn card() -> AnyElement {
    view().child(picker_card()).into_element()
}
