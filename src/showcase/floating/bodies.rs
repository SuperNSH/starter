//! The palettes' contents: the tools, the swatches and the layers. Each
//! writes the shared paint state; the same body shows in a floating panel,
//! a bottom sheet and a popped-out window.

use nsh_base::{button, theme};
use nsh_core::{element::IntoProp, prelude::*};

use super::paint::swatch_color;
use super::state::{LAYER_KEYS, LAYERS, PaletteId, SWATCH_KEYS, SWATCHES, Tool, fill, tr};
use super::view::Floating;
use crate::store::locale;
use crate::ui::button::{ButtonSize, ButtonVariant, button_with, choice_button};

/// The body of palette `id`.
pub(crate) fn palette_body(f: Floating, id: PaletteId) -> AnyElement {
    match id {
        PaletteId::Tools => tools(f).into_element(),
        PaletteId::Colors => colors(f).into_element(),
        PaletteId::Layers => layers(f).into_element(),
    }
}

/// Four tools in a grid, and Clear.
fn tools(f: Floating) -> impl IntoElement {
    view()
        .flex_col()
        .gap_2()
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .gap_1p5()
                .children(Tool::ALL.map(|tool| {
                    choice_button(
                        locale::text(tool.key()),
                        tool.name(),
                        move || f.paint.with(|p| p.tool == tool),
                        false,
                        move || f.paint.update(|p| p.tool = tool),
                    )
                })),
        )
        .child(
            button_with(
                locale::text("floating.clear"),
                ButtonVariant::Ghost,
                ButtonSize::Small,
                move || f.paint.with(|p| p.marks.is_empty()),
                None,
                move || f.paint.update(|p| p.marks.clear()),
            )
            .self_start(),
        )
}

/// A round swatch; the selected one wears a ring in the foreground.
fn swatch(f: Floating, index: usize) -> impl IntoElement {
    let selected = move || f.paint.with(|p| p.swatch == index);
    button()
        .selected(Prop::bind(selected).into_prop())
        .accessibility_label(SWATCHES[index])
        .on_press(move |_: &()| f.paint.update(|p| p.swatch = index))
        // The touch floor on phones; the paint dot stays 18 points inside.
        .size(move || if is_desktop() { px(28.0) } else { px(44.0) })
        .rounded_full()
        .items_center()
        .justify_center()
        .border_1()
        .border_color(move || theme().border)
        .selected_style(|s| s.border_2().border_color(move || theme().foreground))
        .focus(|s| {
            s.outline(px(2.0))
                .outline_offset(px(2.0))
                .outline_color(move || theme().ring)
        })
        .active(|s| s.opacity(0.7))
        .child(
            view()
                .size(px(18.0))
                .rounded_full()
                .bg(move || swatch_color(index)),
        )
}

/// Six swatches and the name of the picked one.
fn colors(f: Floating) -> impl IntoElement {
    view()
        .flex_col()
        .gap_2()
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .gap_1p5()
                .children((0..SWATCHES.len()).map(move |i| swatch(f, i))),
        )
        .child(
            text(move || {
                let swatch = f.paint.with(|p| SWATCH_KEYS[p.swatch]);
                fill("floating.color", &[("v", &tr(swatch))])
            })
            .text_xs()
            .test_id("floating-color")
            .text_color(move || theme().muted_foreground),
        )
}

/// A layer's visibility switch, its name (pressing it makes it the layer
/// drawn on) and its mark count; the top layer is listed first.
fn layer_row(f: Floating, layer: usize) -> impl IntoElement {
    let active = move || f.paint.with(|p| p.layer == layer);
    let visible = move || f.paint.with(|p| p.visible[layer]);
    view()
        .flex_row()
        .items_center()
        .gap_1()
        .child(
            button()
                .accessibility_label(format!("Show {}", LAYERS[layer]))
                .selected(Prop::bind(visible).into_prop())
                .on_press(move |_: &()| f.paint.update(|p| p.visible[layer] = !p.visible[layer]))
                .size(px(24.0))
                .rounded_sm()
                .items_center()
                .justify_center()
                .border_1()
                .border_color(move || theme().border)
                .selected_style(|s| s.bg(move || theme().accent))
                .focus(|s| s.outline(px(2.0)).outline_color(move || theme().ring))
                .child(
                    text(move || if visible() { "●" } else { "○" })
                        .text_xs()
                        .text_color(move || theme().foreground),
                ),
        )
        .child(
            button()
                .accessibility_label(LAYERS[layer])
                .selected(Prop::bind(active).into_prop())
                .on_press(move |_: &()| f.paint.update(|p| p.layer = layer))
                .flex_1()
                .flex_row()
                .items_center()
                .justify_between()
                .px_2()
                .min_h(px(28.0))
                .rounded_sm()
                .hover(|s| s.bg(move || theme().accent))
                .selected_style(|s| s.bg(move || theme().accent))
                .focus(|s| s.outline(px(2.0)).outline_color(move || theme().ring))
                .child(
                    text(locale::text(LAYER_KEYS[layer]))
                        .text_sm()
                        .font_weight(FontWeight::MEDIUM)
                        .text_color(move || theme().foreground),
                )
                .child(
                    text(move || f.paint.with(|p| p.count_on(layer).to_string()))
                        .text_xs()
                        .tabular_nums()
                        .text_color(move || theme().muted_foreground),
                ),
        )
}

/// The layers, top first, and the one drawn on.
fn layers(f: Floating) -> impl IntoElement {
    view()
        .flex_col()
        .gap_1()
        .children(
            (0..LAYERS.len())
                .rev()
                .map(move |layer| layer_row(f, layer)),
        )
        .child(
            text(move || {
                let layer = f.paint.with(|p| LAYER_KEYS[p.layer]);
                fill("floating.drawing_on", &[("v", &tr(layer))])
            })
            .text_xs()
            .test_id("floating-layer")
            .text_color(move || theme().muted_foreground),
        )
}
