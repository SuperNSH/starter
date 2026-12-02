//! The floating UI page: a workspace with a paint canvas under three tool
//! palettes, a toolbar that reopens them, a live HUD, and the readouts of
//! where each palette is. Below 640 points the palettes are bottom sheets.

use std::time::Duration;

use nsh_base::{SheetEvent, sheet, theme};
use nsh_core::{Bounds, Points, prelude::*};

use super::bodies::palette_body;
use super::geometry::{self, Extent};
use super::paint::paint_canvas;
use super::palette::{floating_palette, popped_window, window_switches};
use super::state::{
    LAYER_KEYS, Layout, Paint, PaletteId, SWATCH_KEYS, fill, load_layout, save_layout, tr,
};
use crate::store::locale;
use crate::ui;
use crate::ui::button::{ButtonSize, ButtonVariant, button_with, choice_button};

/// The page's shared state: every part takes this handle.
#[derive(Clone, Copy)]
pub(crate) struct Floating {
    pub layout: Signal<Layout>,
    pub paint: Signal<Paint>,
    /// The workspace's size, from its layout.
    pub area: Signal<Extent>,
    /// The last pointer position over the workspace.
    pub cursor: Signal<Option<(f32, f32)>>,
    /// The canvas's repaints since the HUD last read them.
    pub repaints: Stored<u32>,
    /// Which palettes are popped out into windows, by [`slot`].
    popped: Signal<[bool; 3]>,
    /// The palette shown in the bottom sheet at phone widths.
    sheet: Signal<Option<PaletteId>>,
    /// Popped-out windows let presses through to what is below them.
    pub click_through: Signal<bool>,
    /// Popped-out windows float above the Dock and every app, not only
    /// this one's windows.
    pub on_top: Signal<bool>,
}

fn slot(id: PaletteId) -> usize {
    match id {
        PaletteId::Tools => 0,
        PaletteId::Colors => 1,
        PaletteId::Layers => 2,
    }
}

impl Floating {
    /// Brings `id` to the top of the stack (no change, no notification).
    pub(crate) fn front(self, id: PaletteId) {
        if self.layout.with_untracked(|l| l.order.last() != Some(&id)) {
            self.layout.update(|l| {
                geometry::bring_to_front(&mut l.order, id);
            });
            self.layout.with_untracked(save_layout);
        }
    }

    /// Changes the layout and saves it.
    pub(crate) fn commit(self, f: impl FnOnce(&mut Layout)) {
        self.layout.update(f);
        self.layout.with_untracked(save_layout);
    }

    pub(crate) fn is_popped(self, id: PaletteId) -> bool {
        self.popped.with(|p| p[slot(id)])
    }

    pub(crate) fn set_popped(self, id: PaletteId, popped: bool) {
        self.popped.update(|p| p[slot(id)] = popped);
    }

    /// Opens `id` in a window of its own (desktops).
    pub(crate) fn pop_out(self, id: PaletteId) {
        self.set_popped(id, true);
    }

    /// The toolbar's press for `id`: close an open palette, reopen a closed
    /// one at the front; at phone widths, show it in the sheet.
    fn toggle(self, id: PaletteId) {
        if compact() {
            self.sheet.set(Some(id));
            return;
        }
        let open = self.layout.with_untracked(|l| l.get(id).open);
        self.commit(move |l| l.edit(id, |p| p.open = !open));
        if !open {
            self.front(id);
        }
    }
}

/// Phone widths: the palettes are sheets, not floating panels.
fn compact() -> bool {
    window().width.0 < 640.0
}

/// The names the toolbar's buttons are read by (static).
fn toolbar_name(id: PaletteId) -> &'static str {
    match id {
        PaletteId::Tools => "Toggle Tools",
        PaletteId::Colors => "Toggle Colors",
        PaletteId::Layers => "Toggle Layers",
    }
}

/// The toolbar: a toggle per palette (selected while it shows) and Reset.
fn toolbar(f: Floating) -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap_2()
        .children(PaletteId::ALL.map(|id| {
            choice_button(
                locale::text(id.title_key()),
                toolbar_name(id),
                move || !compact() && f.layout.with(|l| l.get(id).open),
                false,
                move || f.toggle(id),
            )
        }))
        .child(view().flex_1())
        .child(button_with(
            locale::text("floating.reset"),
            ButtonVariant::Ghost,
            ButtonSize::Small,
            false,
            None,
            move || {
                f.popped.set([false; 3]);
                f.commit(|l| *l = Layout::default());
            },
        ))
}

/// One palette's readout: where it is and what it holds to.
fn position_line(f: Floating, id: PaletteId) -> impl IntoElement {
    text(move || {
        let area = f.area.get();
        let p = f.layout.with(|l| l.get(id));
        let state = if f.is_popped(id) {
            tr("floating.pos.popped")
        } else if !p.open {
            tr("floating.pos.closed")
        } else {
            let at = p.at(area);
            let dock = p.dock.describe();
            let (x, y) = (format!("{:.0}", at.x), format!("{:.0}", at.y));
            let mut line = fill("floating.pos.at", &[("x", &x), ("y", &y)]);
            if !dock.is_empty() {
                // `describe` reads "top left"; each reading has its own key.
                let dock = tr(&format!("floating.dock.{}", dock.replace(' ', "_")));
                line.push_str(&fill("floating.pos.docked", &[("dock", &dock)]));
            }
            if p.collapsed {
                line.push_str(&tr("floating.pos.collapsed"));
            }
            line
        };
        format!("{}: {state}", tr(id.title_key()))
    })
    .text_xs()
    .tabular_nums()
    .test_id(&format!("floating-pos-{}", id.slug()))
    .text_color(move || theme().muted_foreground)
}

/// The HUD floating over the workspace: the pointer and the repaint rate.
/// It takes no pointer, so it never covers the canvas.
fn hud(f: Floating) -> impl IntoElement {
    let rate = signal(0_u32);
    let repaints = f.repaints;
    set_interval(Duration::from_secs(1), move || {
        rate.set(repaints.replace(0));
    });
    view()
        .absolute()
        .left(px(12.0))
        .bottom(px(12.0))
        .z_index(100)
        .pointer_events(nsh_core::PointerEvents::None)
        .flex_row()
        .gap_3()
        .px_2()
        .py_1()
        .rounded_full()
        .bg(move || theme().foreground.opacity(0.85))
        .child(
            text(move || match f.cursor.get() {
                Some((x, y)) => format!("x {x:.0} · y {y:.0}"),
                None => "x – · y –".to_owned(),
            })
            .text_xs()
            .tabular_nums()
            .test_id("floating-cursor")
            .text_color(move || theme().background),
        )
        .child(
            text(move || fill("floating.repaints", &[("n", &rate.get())]))
                .text_xs()
                .tabular_nums()
                .test_id("floating-rate")
                .text_color(move || theme().background),
        )
}

/// The workspace: the canvas, the palettes floating over it, the HUD.
fn workspace(f: Floating) -> impl IntoElement {
    view()
        .w_full()
        .h(move || if compact() { px(380.0) } else { px(520.0) })
        .rounded(move || theme().radius)
        .overflow_hidden()
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().background)
        .test_id("floating-workspace")
        .on_layout(move |frame: &Bounds<Points>| {
            f.area.set(Extent {
                w: frame.size.width.0,
                h: frame.size.height.0,
            })
        })
        .on_mouse_move(move |e: &MouseEvent| f.cursor.set(Some((e.position.x.0, e.position.y.0))))
        .child(paint_canvas(f))
        .children(PaletteId::ALL.map(|id| {
            when(
                move || !compact() && !f.is_popped(id) && f.layout.with(|l| l.get(id).open),
                move || floating_palette(f, id),
            )
        }))
        .child(hud(f))
}

/// The bottom sheet a palette shows in at phone widths.
fn palette_sheet(f: Floating) -> impl IntoElement {
    when(
        move || f.sheet.get().is_some(),
        move || {
            let id = f.sheet.get_untracked().unwrap_or(PaletteId::Tools);
            sheet()
                .open(move || Some(f.sheet.get().is_some()))
                .side(Placement::Bottom)
                .close_on_swipe(true)
                .on_open_change(move |e: &SheetEvent| {
                    if let SheetEvent::OpenChange(false, _) = e {
                        f.sheet.set(None);
                    }
                })
                .backdrop_style(|s| s.bg(ui::tokens::backdrop()))
                .popup_style(|s| {
                    s.bg(move || theme().card)
                        .rounded_t(px(16.0))
                        .border_t_1()
                        .border_color(move || theme().border)
                        .flex_col()
                        .gap_3()
                        .p_4()
                        .pb(move || px(safe_area().bottom.0 + 20.0))
                        .shadow_lg()
                })
                .child(
                    view()
                        .flex_row()
                        .items_center()
                        .justify_between()
                        .child(ui::text::section_title(locale::text(id.title_key())))
                        .child(button_with(
                            locale::text("floating.done"),
                            ButtonVariant::Primary,
                            ButtonSize::Small,
                            false,
                            None,
                            move || f.sheet.set(None),
                        )),
                )
                .child(palette_body(f, id))
        },
    )
}

/// The paint readout: what the next press draws, and how much is drawn.
fn paint_line(f: Floating) -> impl IntoElement {
    text(move || {
        f.paint.with(|p| {
            let mut line = fill(
                "floating.paint.line",
                &[
                    ("tool", &tr(p.tool.key())),
                    ("swatch", &tr(SWATCH_KEYS[p.swatch])),
                    ("layer", &tr(LAYER_KEYS[p.layer])),
                    ("n", &p.marks.len()),
                ],
            );
            if let Some(last) = p.marks.last() {
                let swatch = tr(SWATCH_KEYS[last.swatch]);
                line.push_str(&fill("floating.paint.last", &[("swatch", &swatch)]));
            }
            line
        })
    })
    .text_sm()
    .tabular_nums()
    .test_id("floating-paint")
    .text_color(move || theme().foreground)
}

/// The page.
pub fn floating_page() -> impl IntoElement {
    let f = Floating {
        layout: signal(load_layout()),
        paint: signal(Paint::default()),
        area: signal(Extent::default()),
        cursor: signal(None),
        repaints: stored(0),
        popped: signal([false; 3]),
        sheet: signal(None),
        click_through: signal(false),
        on_top: signal(false),
    };
    let front = move || {
        f.layout.with(|l| {
            l.order
                .last()
                .map_or(String::new(), |id| tr(id.title_key()))
        })
    };
    view()
        .flex_1()
        .bg(move || theme().background)
        .child(
            ui::layout::page_scroll(0.0).child(
                ui::layout::page_body()
                    .child(ui::text::page_intro(
                        locale::text("floating.title"),
                        locale::text("floating.intro"),
                    ))
                    .child(ui::layout::section(
                        locale::text("floating.workspace"),
                        view()
                            .flex_col()
                            .gap_3()
                            .child(ui::text::muted(locale::text("floating.workspace_note")))
                            .child(toolbar(f))
                            .child(workspace(f))
                            .child(paint_line(f)),
                    ))
                    .child(ui::layout::section(
                        locale::text("floating.palettes"),
                        view()
                            .flex_col()
                            .gap_1()
                            .children(PaletteId::ALL.map(|id| position_line(f, id)))
                            .child(
                                text(move || fill("floating.front", &[("v", &front())]))
                                    .text_xs()
                                    .test_id("floating-front")
                                    .text_color(move || theme().muted_foreground),
                            )
                            .child(ui::text::muted(locale::text("floating.palettes_note"))),
                    ))
                    .child(when(is_desktop(), move || {
                        ui::layout::section(locale::text("floating.windows"), window_switches(f))
                    })),
            ),
        )
        .child(palette_sheet(f))
        .child(when(is_desktop(), move || {
            view().children(PaletteId::ALL.map(|id| popped_window(f, id)))
        }))
}
