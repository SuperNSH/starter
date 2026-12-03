use nsh_base::theme;
use nsh_core::{element::LayoutAnimation, prelude::*};

use super::{Said, api_line, section, status_line};

const ROW: f32 = 64.0;

const ITEMS: [&str; 4] = ["One", "Two", "Three", "Four"];

fn order_line(items: &[usize]) -> String {
    items
        .iter()
        .map(|i| ITEMS[*i])
        .collect::<Vec<_>>()
        .join(" · ")
}

fn handle(
    slot: usize,
    label: &'static str,
    order: Signal<Vec<usize>>,
    dragging: Signal<Option<usize>>,
) -> impl IntoElement {
    let y = animated_value(0.0);
    let is_dragging = move || dragging.get() == Some(slot);
    view().h(px(ROW)).justify_center().child(
        view()
            .test_id(label)
            .flex_row()
            .items_center()
            .gap(px(10.0))
            .h(px(56.0))
            .px(px(14.0))
            .rounded(move || theme().radius)
            .bg(move || theme().secondary)
            .border_1()
            .style_when(is_dragging, |s| s.border_color(move || theme().primary))
            .style_when(
                move || !is_dragging(),
                |s| s.border_color(move || theme().border),
            )
            .pan_values(None, Some(&y))
            .on_pan_start(move |_: &PanEvent| dragging.set(Some(slot)))
            .on_pan_end(move |e: &PanEvent| {
                dragging.set(None);
                let steps = rows_moved(e.translation.y.0, e.cancelled);
                if steps != 0.0
                    && let Some(to) = move_within(order.get_untracked(), slot, steps as i32)
                {
                    animate_layout(LayoutAnimation::SPRING);
                    order.update(move |order| {
                        let from = order.iter().position(|&s| s == slot).expect("dragged row");
                        order.remove(from);
                        order.insert(to, slot);
                    });
                }
                y.spring(0.0, Spring::default());
            })
            .bind_translate_y(&y)
            .child(view().gap(px(3.0)).children((0..3).map(|_| {
                view()
                    .w(px(16.0))
                    .h(px(2.0))
                    .rounded(px(1.0))
                    .bg(move || theme().muted_foreground)
            })))
            .child(
                text(label)
                    .text_size(px(15.0))
                    .font_weight(FontWeight::MEDIUM)
                    .text_color(move || theme().secondary_foreground),
            ),
    )
}

fn move_within(order: Vec<usize>, slot: usize, steps: i32) -> Option<usize> {
    let from = order.iter().position(|&s| s == slot)?;
    let to = (from as i32 + steps).clamp(0, order.len() as i32 - 1) as usize;
    (to != from).then_some(to)
}

pub(crate) fn drop_reorder() -> impl IntoElement {
    let order = signal((0..ITEMS.len()).collect::<Vec<usize>>());
    let dragging = signal(None::<usize>);
    section(
        "motion.drag.title",
        "motion.drag.subtitle",
        view()
            .flex_col()
            .gap(px(8.0))
            .child(each(
                order,
                |slot| *slot,
                move |slot: ReadSignal<usize>, _: ReadSignal<usize>| {
                    handle(slot.get(), ITEMS[slot.get()], order, dragging)
                },
            ))
            .child(status_line("drop-order", move || {
                Said::new("motion.drag.order")
                    .with("order", order_line(&order.get()))
                    .text()
            }))
            .child(api_line(
                "motion.drag.api",
                "pan_values(None, Some(&y)) + on_pan_end",
            )),
    )
}

fn rows_moved(dy: f32, cancelled: bool) -> f32 {
    if cancelled { 0.0 } else { (dy / ROW).round() }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_cancelled_drag_moves_no_row() {
        assert_eq!(rows_moved(ROW * 2.2, false), 2.0);
        assert_eq!(rows_moved(ROW * 2.2, true), 0.0);
    }
}
