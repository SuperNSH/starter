//! The sheet: supplementary work on an edge panel, over a backdrop; on
//! phones the same structure is the bottom sheet.

use nsh_base::{SheetEvent, sheet, theme};
use nsh_core::prelude::*;

/// A panel sliding from `side`, shown while `open`; its dismissal (a
/// backdrop press, Escape, back, a swipe) writes `open` back.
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
            // A side panel is 320 wide and full height; a top or bottom
            // sheet spans the width and hugs its content.
            let mut s = if matches!(side, Placement::Left | Placement::Right) {
                s.w(px(320.0)).max_w(px(320.0)).h_full()
            } else {
                s.w_full().max_h(relative(0.9))
            };
            s = s
                .bg(move || theme().card)
                .text_color(move || theme().card_foreground)
                .shadow_lg();
            // The corners open toward the screen edge the panel slides
            // from; the radius is a constant of the sheet family.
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
                // The inset plus 16 on every edge: a later `p_4` would drop the inset.
                .pt_safe_area_plus(px(16.0))
                .pr_safe_area_plus(px(16.0))
                .pb_safe_area_plus(px(16.0))
                .pl_safe_area_plus(px(16.0))
                .child(content()),
        )
}
