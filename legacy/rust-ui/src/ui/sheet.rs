use nsh_base::{SheetEvent, sheet, theme};
use nsh_core::prelude::*;

pub fn sheet_of(
    open: Signal<bool>,
    side: Placement,
    content: impl Fn() -> nsh_core::element::AnyElement + 'static,
) -> impl IntoElement {
    sheet()
        .open(move || Some(open.get()))
        .on_open_change(move |e: &SheetEvent| {
            if let SheetEvent::OpenChange(next, _) = e {
                open.set(*next);
            }
        })
        .side(side)
        .popup_style(move |s| {
            let mut s = if matches!(side, Placement::Left | Placement::Right) {
                s.w(px(320.0)).max_w(px(320.0)).h_full()
            } else {
                s.w_full().max_h(relative(0.9))
            };
            s = super::glass::paint(s, super::glass::sheet_ground)
                .text_color(move || theme().card_foreground)
                .shadow_lg();
            if side == Placement::Right {
                s = s.rounded_l(px(12.0));
            }
            if side == Placement::Left {
                s = s.rounded_r(px(12.0));
            }
            if side == Placement::Top {
                s = s.rounded_b(px(12.0));
            }
            if side == Placement::Bottom {
                s = s.rounded_t(px(12.0));
            }
            s
        })
        .backdrop_style(|s| s.bg(crate::ui::tokens::backdrop()))
        .child(
            view()
                .w_full()
                .flex_col()
                .gap_3()
                .pt_safe_area_plus(px(16.0))
                .pr_safe_area_plus(px(16.0))
                .pb_safe_area_plus(px(16.0))
                .pl_safe_area_plus(px(16.0))
                .child(content()),
        )
}
