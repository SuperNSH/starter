use std::sync::Arc;

use nsh_base::theme;
use nsh_core::{element::LayoutTransition, prelude::*};

use super::{api_line, section};
use crate::store::locale;

fn card(large: bool, open: Signal<bool>) -> impl IntoElement {
    let key: Option<Arc<str>> = Some(Arc::from("motion-shared-card"));
    let spring: Option<LayoutTransition> = Some(LayoutTransition::spring(Spring::default()));
    view()
        .shared_element(key)
        .shared_transition(spring)
        .on_press(move |_: &()| open.update(|o| *o = !*o))
        .active(|s| s.opacity(0.85))
        .role(AccessibilityRole::Button)
        .when(large, |card| card.h(px(160.0)))
        .when(!large, |card| card.h(px(64.0)).w(px(160.0)))
        .items_center()
        .justify_center()
        .rounded(move || theme().radius)
        .bg(move || theme().primary)
        .child(
            text(locale::text(if large {
                "motion.shared.close"
            } else {
                "motion.shared.open"
            }))
            .text_size(px(14.0))
            .font_weight(FontWeight::SEMIBOLD)
            .text_color(move || theme().primary_foreground),
        )
}

pub(crate) fn shared_card() -> impl IntoElement {
    let open = signal(false);
    section(
        "motion.shared.title",
        "motion.shared.subtitle",
        view()
            .flex_col()
            .gap(px(12.0))
            .child(when(move || !open.get(), move || card(false, open)))
            .child(when(move || open.get(), move || card(true, open)))
            .child(api_line(
                "motion.shared.api",
                "shared_element / shared_transition",
            )),
    )
}
