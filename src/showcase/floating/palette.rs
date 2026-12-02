//! A palette's frame: the title bar it is dragged by, its collapse, close
//! and pop-out buttons, and the window a popped-out palette lives in.

use nsh_base::theme;
use nsh_core::{
    TouchEvent, TouchPhase,
    desktop::{WindowAttributes, WindowKind, WindowLevel, WindowPointerEvents},
    element::desktop::{OpenChange, window as desktop_window},
    prelude::*,
};

use super::bodies::palette_body;
use super::geometry::{self, Dock, Pos};
use super::state::{PaletteId, TITLE_BAR, fill, tr};
use super::view::Floating;
use crate::store::locale;
use crate::ui::button::icon_svg_button;
use crate::ui::controls::switch_row_with;
use crate::ui::icons::lucide;
use crate::ui::text::muted;

const COLLAPSE: &str = lucide!(r#"<path d="m18 15-6-6-6 6"/>"#);
const EXPAND: &str = lucide!(r#"<path d="m6 9 6 6 6-6"/>"#);
const CLOSE: &str = lucide!(r#"<path d="M18 6 6 18"/><path d="m6 6 12 12"/>"#);
const POP_OUT: &str = lucide!(
    r#"<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>"#
);

/// What screen readers hear for a palette's buttons (names are static).
struct Names {
    collapse: &'static str,
    expand: &'static str,
    close: &'static str,
    pop_out: &'static str,
}

fn names(id: PaletteId) -> Names {
    match id {
        PaletteId::Tools => Names {
            collapse: "Collapse Tools",
            expand: "Expand Tools",
            close: "Close Tools",
            pop_out: "Pop out Tools",
        },
        PaletteId::Colors => Names {
            collapse: "Collapse Colors",
            expand: "Expand Colors",
            close: "Close Colors",
            pop_out: "Pop out Colors",
        },
        PaletteId::Layers => Names {
            collapse: "Collapse Layers",
            expand: "Expand Layers",
            close: "Close Layers",
            pop_out: "Pop out Layers",
        },
    }
}

/// The title bar's drag handle: a press brings the palette to the front, a
/// drag moves it (clamped to the workspace), the release snaps it to an
/// edge it is near and saves the layout.
fn handle(f: Floating, id: PaletteId) -> impl IntoElement {
    // Where the palette sat when the drag began.
    let origin = stored(None::<Pos>);
    let settle = move || {
        if origin.replace(None).is_none() {
            return;
        }
        let area = f.area.get_untracked();
        f.commit(move |layout| {
            layout.edit(id, |p| {
                let (pos, dock) = geometry::snap(p.at(area), p.size(), area);
                p.pos = pos;
                p.dock = dock;
            })
        });
    };
    view()
        .flex_1()
        .h_full()
        .justify_center()
        .pl_3()
        .test_id(&format!("floating-handle-{}", id.slug()))
        .label(format!("Move {}", id.title()))
        .claim_touches(TouchClaim::on_start())
        .keep_touches(true)
        .on_responder_grant(move |_: &ResponderEvent| {
            f.front(id);
            let area = f.area.get_untracked();
            origin.replace(Some(f.layout.with_untracked(|l| l.get(id).at(area))));
        })
        .on_responder_move(move |e: &ResponderEvent| {
            let Some(from) = origin.get() else { return };
            let area = f.area.get_untracked();
            let to = Pos {
                x: from.x + e.gesture.delta.x.0,
                y: from.y + e.gesture.delta.y.0,
            };
            f.layout.update(|layout| {
                layout.edit(id, |p| {
                    p.pos = geometry::clamp(to, p.size(), area);
                    p.dock = Dock::default();
                })
            });
        })
        .on_responder_release(move |_: &ResponderEvent| settle())
        .on_responder_terminate(move |_: &ResponderEvent| settle())
        .child(
            text(locale::text(id.title_key()))
                .text_sm()
                .font_weight(FontWeight::SEMIBOLD)
                .text_color(move || theme().foreground),
        )
}

/// The title bar: the handle, then the buttons (outside the handle, so a
/// press on them is not a drag).
fn title_bar(f: Floating, id: PaletteId) -> impl IntoElement {
    let n = names(id);
    let collapsed = move || f.layout.with(|l| l.get(id).collapsed);
    let toggle = move || {
        f.commit(move |layout| layout.edit(id, |p| p.collapsed = !p.collapsed));
    };
    view()
        .flex_row()
        .items_center()
        .h(px(TITLE_BAR))
        .pr_1()
        .bg(move || theme().muted)
        .child(handle(f, id))
        .child(when(is_desktop(), move || {
            icon_svg_button(POP_OUT, n.pop_out, move || f.pop_out(id))
        }))
        .child(
            when(collapsed, move || icon_svg_button(EXPAND, n.expand, toggle))
                .otherwise(move || icon_svg_button(COLLAPSE, n.collapse, toggle)),
        )
        .child(icon_svg_button(CLOSE, n.close, move || {
            f.commit(move |layout| layout.edit(id, |p| p.open = false));
        }))
}

/// A floating palette in the workspace, placed from the layout, stacked by
/// its place in the order; a press anywhere on it brings it to the front.
pub(crate) fn floating_palette(f: Floating, id: PaletteId) -> impl IntoElement {
    let at = move || {
        let area = f.area.get();
        f.layout.with(|l| l.get(id).at(area))
    };
    let collapsed = move || f.layout.with(|l| l.get(id).collapsed);
    view()
        .absolute()
        .left(move || px(at().x))
        .top(move || px(at().y))
        .w(px(id.body().w))
        .h(move || px(f.layout.with(|l| l.get(id).size().h)))
        .z_index(move || f.layout.with(|l| geometry::z_of(&l.order, &id)))
        .test_id(&format!("floating-panel-{}", id.slug()))
        .on_touch(move |e: &TouchEvent| {
            if e.phase == TouchPhase::Start {
                f.front(id);
            }
        })
        .flex_col()
        .rounded(move || theme().radius)
        .overflow_hidden()
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().card)
        .shadow_lg()
        .child(title_bar(f, id))
        .child(when(
            move || !collapsed(),
            move || view().flex_1().p_2().child(palette_body(f, id)),
        ))
}

/// The palette as a window of its own on the desktops: a floating panel
/// above the app's windows, open while popped out; closing it puts the
/// palette back in the workspace.
pub(crate) fn popped_window(f: Floating, id: PaletteId) -> impl IntoElement {
    let attributes = move || {
        let mut a = WindowAttributes::default();
        a.level = Some(if f.on_top.get() {
            WindowLevel::AboveDock
        } else {
            WindowLevel::Floating
        });
        a.pointer_events = Some(if f.click_through.get() {
            WindowPointerEvents::None
        } else {
            WindowPointerEvents::Auto
        });
        a
    };
    let body = id.body();
    desktop_window()
        .id(format!("floating-{}", id.slug()))
        .kind(WindowKind::Panel)
        // The system draws the title once, in the language at opening.
        .title(tr(id.title_key()))
        .default_size(size(px(body.w + 24.0), px(body.h + 24.0)))
        .attributes(attributes)
        .open(move || f.is_popped(id))
        .on_open_change(move |change: &OpenChange| {
            if !change.open {
                f.set_popped(id, false);
            }
        })
        .content(move || {
            view()
                .flex_1()
                .p_3()
                .bg(move || theme().card)
                .text_color(move || theme().card_foreground)
                .child(palette_body(f, id))
        })
}

/// The popped-out windows' switches: click-through
/// (`NSWindow.ignoresMouseEvents`, `WS_EX_TRANSPARENT`) and above every
/// app's windows, applied live to the open ones.
pub(crate) fn window_switches(f: Floating) -> impl IntoElement {
    let state = move || {
        let through = tr(if f.click_through.get() {
            "floating.windows.through"
        } else {
            "floating.windows.take"
        });
        let level = tr(if f.on_top.get() {
            "floating.windows.every_app"
        } else {
            "floating.windows.this_app"
        });
        fill(
            "floating.windows.state",
            &[("through", &through), ("level", &level)],
        )
    };
    view()
        .flex_col()
        .gap_2()
        .max_w(px(480.0))
        .child(switch_row_with(
            locale::text("floating.windows.click_through"),
            move || f.click_through.get(),
            move |on| f.click_through.set(on),
            "Click-through",
        ))
        .child(switch_row_with(
            locale::text("floating.windows.on_top"),
            move || f.on_top.get(),
            move |on| f.on_top.set(on),
            "Always on top",
        ))
        .child(view().test_id("floating-windows").child(muted(state)))
        .child(muted(locale::text("floating.windows.note")))
}
