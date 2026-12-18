use nsh_core::{
    mobile::{TabBarItem, tab_bar},
    prelude::*,
};

use rust_i18n::t;

use super::widgets::{hint, localized, panel};
use crate::store::locale;

#[component]
fn TabBarCard() -> impl IntoElement {
    let selected = signal(0_u32);
    panel(
        "platform.tabbar.title",
        [
            tab_bar()
                .items(move || {
                    vec![
                        TabBarItem::new(SharedString::from(localized("platform.tabbar.one")())),
                        TabBarItem::new(SharedString::from(localized("platform.tabbar.two")())),
                    ]
                })
                .selected_index(selected)
                .on_change(move |&index: &u32| selected.set(index))
                .into_element(),
            text(move || {
                locale::app_locale();
                let which = if selected.get() == 0 {
                    t!("platform.tabbar.one")
                } else {
                    t!("platform.tabbar.two")
                };
                format!("{}: {}", t!("platform.tabbar.selected"), which)
            })
            .text_sm()
            .tabular_nums()
            .test_id("platform-tabbar-selected")
            .into_element(),
            hint("platform.tabbar.hint"),
        ],
    )
}

pub(crate) fn card() -> AnyElement {
    view().child(tab_bar_card()).into_element()
}
