use super::{
    clipboard_card, desktop_card, device, files, i18n_card, keyboard, notifications_card,
    picker_card, safe_area, speech_card, tabbar_card,
};

use nsh_base::theme;
use nsh_core::prelude::*;

use super::widgets::localized;

fn page(title: &'static str, scroll_id: &'static str, cards: Vec<AnyElement>) -> AnyElement {
    crate::ui::layout::page_scroll(0.0)
        .test_id(scroll_id)
        .child(
            view()
                .w_full()
                .flex_col()
                .pt(px(crate::ui::layout::page_top()))
                .pr_safe_area_plus(px(16.0))
                .pl_safe_area_plus(px(16.0))
                .pb(move || {
                    let bars = crate::ui::layout::page_bottom(0.0).0;
                    px(keyboard_height().0.max(bars) + 24.0)
                })
                .gap_6()
                .text_color(move || theme().foreground)
                .child(crate::ui::text::page_heading(localized(title)))
                .children(cards),
        )
        .into_element()
}

pub fn platform_page() -> impl IntoElement {
    page(
        "platform.title",
        "platform-page-scroll",
        vec![
            safe_area::card(),
            clipboard_card::card(),
            picker_card::card(),
            speech_card::card(),
            notifications_card::card(),
            files::card(),
            i18n_card::card(),
            desktop_card::card(),
            tabbar_card::card(),
            keyboard::card(),
        ],
    )
}

pub fn platform_device_page() -> impl IntoElement {
    page(
        "platform.device.page_title",
        "device-page-scroll",
        device::cards(),
    )
}
