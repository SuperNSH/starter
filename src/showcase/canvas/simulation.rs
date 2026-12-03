use std::time::Duration;

use nsh_base::theme;
use nsh_core::{Bounds, Points, prelude::*};

use super::{Palette, caption, section, tool_button};
use crate::store::locale;
use rust_i18n::t;

const BARS: usize = 48;
const PERIOD: u64 = 33;

fn bar_height(i: usize, tick: u32) -> f32 {
    let t = tick as f32 * 0.09;
    let a = (i as f32 * 0.42 + t).sin();
    let b = (i as f32 * 0.13 - t * 0.62).sin();
    0.18 + 0.72 * (0.55 * a + 0.45 * b + 1.0) / 2.0
}

fn draw(width: f32, height: f32, tick: u32) -> Painter {
    let c = Palette::now();
    let step = width / BARS as f32;
    let bar_w = (step * 0.62).max(1.0);
    let mut p = Painter::new();
    for i in 0..BARS {
        let h = bar_height(i, tick) * (height - 6.0);
        p = p
            .fill_color(c.series[0].opacity(0.35 + 0.65 * bar_height(i, tick)))
            .begin_path()
            .round_rect(
                Bounds::new(
                    point(px(i as f32 * step + (step - bar_w) / 2.0), px(height - h)),
                    size(px(bar_w), px(h)),
                ),
                px(bar_w / 2.0),
            )
            .fill();
    }
    p
}

#[component]
pub(crate) fn FrameLoop() -> impl IntoElement {
    let tick = signal(0_u32);
    let playing = signal(true);
    let canvas_width = signal(0.0_f32);
    let height = 140.0;
    effect(move || {
        if !playing.get() {
            return;
        }
        set_interval(Duration::from_millis(PERIOD), move || {
            tick.update(|t| *t += 1);
        });
    });
    let readout = move || {
        locale::app_locale();
        t!("canvas.tick", n = tick.get()).to_string()
    };
    let canvas = canvas(move || draw(canvas_width.get(), height, tick.get()))
        .h(px(height))
        .test_id("sweep")
        .label("Animated sweep")
        .on_layout(move |frame: &Bounds<Points>| canvas_width.set(frame.size.width.0))
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().muted);
    view().child(section(
        locale::text("canvas.frame_loop.title"),
        locale::text("canvas.frame_loop.subtitle"),
        view()
            .gap_3()
            .child(canvas)
            .child(
                view()
                    .flex_row()
                    .gap_2()
                    .child(view().test_id("sim-toggle").child(tool_button(
                        move || {
                            locale::text(if playing.get() {
                                "canvas.action.pause"
                            } else {
                                "canvas.action.play"
                            })()
                        },
                        false,
                        move || playing.update(|p| *p = !*p),
                    )))
                    .child(view().test_id("frame-loop-reset").child(tool_button(
                        locale::text("canvas.action.reset"),
                        false,
                        move || tick.set(0),
                    ))),
            )
            .child(caption("tick-count", readout)),
    ))
}
