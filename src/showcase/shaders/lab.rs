//! The shader lab: the four demos on one `shader` view, driven by the
//! app's own clock (so pause, reset and speed are exact) and by sliders,
//! with the fractal panned by drag and the ripple following the pointer.

use std::time::Duration;

use nsh_base::theme;
use nsh_core::{Bounds, Points, prelude::*};

use super::{
    demos::{DEMOS, program},
    widgets::{action, readout, section, slider_row, switch},
};
use crate::store::locale;
use crate::ui;
use rust_i18n::t;

/// The clock's tick: about 60 a second, on the engine's clock.
const TICK: Duration = Duration::from_millis(16);
const SPEEDS: [(f32, &str); 5] = [
    (0.25, "0.25×"),
    (0.5, "0.5×"),
    (1.0, "1×"),
    (2.0, "2×"),
    (4.0, "4×"),
];
const NAMES: [&str; 4] = [DEMOS[0].name, DEMOS[1].name, DEMOS[2].name, DEMOS[3].name];

/// Every value the demos read, as signals of the lab.
#[derive(Clone, Copy)]
struct Lab {
    demo: Signal<usize>,
    time: Signal<f32>,
    playing: Signal<bool>,
    speed: Signal<f32>,
    scale: Signal<f64>,
    swirl: Signal<f64>,
    iterations: Signal<f64>,
    julia: Signal<bool>,
    center: Signal<(f32, f32)>,
    zoom: Signal<f32>,
    pointer: Signal<(f32, f32)>,
    amplitude: Signal<f64>,
    rings: Signal<f64>,
    blend: Signal<f64>,
    light: Signal<f64>,
    size: Signal<(f32, f32)>,
    last: Signal<(f32, f32)>,
}

impl Lab {
    /// The demo's two parameters, as its WGSL reads `a` and `b`.
    fn params(&self, demo: usize) -> (f32, f32) {
        match demo {
            0 => (
                self.scale.get() as f32,
                self.swirl.get() as f32 / 100.0 * 3.0,
            ),
            1 => (
                self.iterations.get() as f32,
                f32::from(u8::from(self.julia.get())),
            ),
            2 => (self.amplitude.get() as f32 / 100.0, self.rings.get() as f32),
            _ => (
                self.blend.get() as f32 / 100.0 * 0.8,
                (self.light.get() as f32).to_radians(),
            ),
        }
    }

    /// A point of the stage as 0..1 of its box.
    fn uv(&self, at: Point<Points>) -> (f32, f32) {
        let (w, h) = self.size.get_untracked();
        (
            (at.x.0 / w.max(1.0)).clamp(0.0, 1.0),
            (at.y.0 / h.max(1.0)).clamp(0.0, 1.0),
        )
    }

    /// The pointer went down or moved on the stage: the ripple follows it,
    /// the fractal pans by the move.
    fn touch(&self, at: Point<Points>, start: bool) {
        let here = (at.x.0, at.y.0);
        match self.demo.get_untracked() {
            1 if !start => {
                let (last, h, z) = (
                    self.last.get_untracked(),
                    self.size.get_untracked().1,
                    self.zoom.get_untracked(),
                );
                // The box's height spans 3 / zoom units of the plane.
                let unit = 3.0 / z / h.max(1.0);
                self.center.update(|c| {
                    *c = (
                        c.0 - (here.0 - last.0) * unit,
                        c.1 - (here.1 - last.1) * unit,
                    )
                });
            }
            2 => self.pointer.set(self.uv(at)),
            _ => {}
        }
        self.last.set(here);
    }
}

/// The stage for demo `i`: its compiled program over a muted box, with
/// its name drawn over it; a source that fails to compile shows why.
fn stage(lab: Lab, i: usize) -> AnyElement {
    let compiled = match program(i) {
        Ok(compiled) => compiled,
        Err(e) => {
            return view()
                .h(px(280.0))
                .items_center()
                .justify_center()
                .rounded(move || theme().radius)
                .bg(move || theme().muted)
                .child(ui::text::muted({
                    let error = e.to_string();
                    move || {
                        locale::app_locale();
                        t!("shaders.not_compiled", name = DEMOS[i].name, error = &error).to_string()
                    }
                }))
                .into_element();
        }
    };
    shader()
        .source(compiled)
        .uniform("tint_a", move || color(theme().chart_1))
        .uniform("tint_b", move || color(theme().chart_2))
        .uniform("time", move || lab.time.get())
        .uniform("a", move || lab.params(i).0)
        .uniform("b", move || lab.params(i).1)
        .uniform("center", move || {
            let c = lab.center.get();
            [c.0, c.1]
        })
        .uniform("zoom", move || lab.zoom.get())
        .uniform("pointer", move || {
            let p = lab.pointer.get();
            [p.0, p.1]
        })
        .h(px(if is_desktop() { 340.0 } else { 260.0 }))
        .rounded(move || theme().radius)
        .overflow_hidden()
        .bg(move || theme().muted)
        .p_3()
        .test_id("shader-stage")
        .label(DEMOS[i].name)
        .on_layout(move |frame: &Bounds<Points>| {
            lab.size.set((frame.size.width.0, frame.size.height.0))
        })
        .claim_touches(TouchClaim::on_start())
        .keep_touches(true)
        .on_responder_grant(move |e: &ResponderEvent| lab.touch(e.location, true))
        .on_responder_move(move |e: &ResponderEvent| lab.touch(e.location, false))
        .child(
            text(format!("{} · WGSL", DEMOS[i].name))
                .text_xs()
                .text_color(move || theme().foreground.opacity(0.75)),
        )
        .into_element()
}

/// The sliders and switches of demo `i`.
fn params(lab: Lab, i: usize) -> AnyElement {
    let body = view().gap_3();
    match i {
        0 => body
            .child(slider_row("Scale", "shaders.scale", lab.scale, 1.0, 20.0))
            .child(slider_row("Swirl", "shaders.swirl", lab.swirl, 0.0, 100.0)),
        1 => body
            .child(slider_row(
                "Iterations",
                "shaders.iterations",
                lab.iterations,
                16.0,
                256.0,
            ))
            .child(switch("Julia set", "shaders.julia_set", lab.julia))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_2()
                    .child(action(locale::text("shaders.zoom_out"), false, move || {
                        lab.zoom.update(|z| *z = (*z / 1.5).max(0.2))
                    }))
                    .child(action(locale::text("shaders.zoom_in"), false, move || {
                        lab.zoom.update(|z| *z = (*z * 1.5).min(5000.0))
                    }))
                    .child(action(
                        locale::text("shaders.reset_view"),
                        false,
                        move || {
                            lab.center.set((-0.5, 0.0));
                            lab.zoom.set(1.0);
                        },
                    )),
            )
            .child(readout("shaders-view", move || {
                let c = lab.center.get();
                let set = if lab.julia.get() {
                    "Julia"
                } else {
                    "Mandelbrot"
                };
                let (x, y, zoom) = (
                    format!("{:.3}", c.0),
                    format!("{:.3}", c.1),
                    format!("{:.1}", lab.zoom.get()),
                );
                locale::app_locale();
                t!("shaders.view", set = set, x = x, y = y, zoom = zoom).to_string()
            })),
        2 => body
            .child(slider_row(
                "Amplitude",
                "shaders.amplitude",
                lab.amplitude,
                0.0,
                100.0,
            ))
            .child(slider_row("Rings", "shaders.rings", lab.rings, 5.0, 60.0))
            .child(readout("shaders-pointer", move || {
                let p = lab.pointer.get();
                let (x, y) = (format!("{:.2}", p.0), format!("{:.2}", p.1));
                locale::app_locale();
                t!("shaders.touch_at", x = x, y = y).to_string()
            })),
        _ => body
            .child(slider_row("Blend", "shaders.blend", lab.blend, 0.0, 100.0))
            .child(slider_row("Light", "shaders.light", lab.light, 0.0, 360.0)),
    }
    .into_element()
}

/// The clock's controls: play or pause, reset, and the speed.
fn transport(lab: Lab) -> impl IntoElement {
    view()
        .flex_row()
        .flex_wrap()
        .items_center()
        .gap_2()
        .child(view().test_id("shaders-play").child(action(
            move || {
                locale::text(if lab.playing.get() {
                    "shaders.pause"
                } else {
                    "shaders.play"
                })()
            },
            false,
            move || lab.playing.update(|p| *p = !*p),
        )))
        .child(action(locale::text("shaders.restart"), false, move || {
            lab.time.set(0.0)
        }))
        .child(ui::tabs::toolbar_divider())
        .children(SPEEDS.map(|(v, name)| {
            ui::button::choice_button(
                name,
                name,
                move || lab.speed.get() == v,
                false,
                move || lab.speed.set(v),
            )
        }))
}

/// The lab section.
#[component]
pub(crate) fn ShaderLab() -> impl IntoElement {
    let lab = Lab {
        demo: signal(0),
        time: signal(0.0),
        playing: signal(true),
        speed: signal(1.0),
        scale: signal(6.0),
        swirl: signal(30.0),
        iterations: signal(96.0),
        julia: signal(false),
        center: signal((-0.5, 0.0)),
        zoom: signal(1.0),
        pointer: signal((0.5, 0.5)),
        amplitude: signal(60.0),
        rings: signal(30.0),
        blend: signal(30.0),
        light: signal(45.0),
        size: signal((0.0, 0.0)),
        last: signal((0.0, 0.0)),
    };
    // The interval lives while playing: pausing disposes it, so a paused
    // shader is not redrawn (its uniforms stop changing).
    effect(move || {
        if lab.playing.get() {
            set_interval(TICK, move || {
                let step = TICK.as_secs_f32() * lab.speed.get_untracked();
                lab.time.update(|t| *t += step);
            });
        }
    });
    let clock = computed(move || {
        let state = locale::text(if lab.playing.get() {
            "shaders.playing"
        } else {
            "shaders.paused"
        })();
        let speed = SPEEDS
            .iter()
            .find(|s| s.0 == lab.speed.get())
            .map_or("", |s| s.1);
        format!("t {:.1} s · {speed} · {state}", lab.time.get())
    });
    section(
        locale::text("shaders.lab.title"),
        locale::text("shaders.lab.about"),
        view()
            .gap_3()
            .child(ui::tabs::tab_bar(
                move || lab.demo.get(),
                &NAMES,
                move |i| lab.demo.set(i),
            ))
            .child(ui::text::muted(move || {
                locale::text(DEMOS[lab.demo.get()].about)()
            }))
            .children(
                (0..DEMOS.len()).map(|i| when(move || lab.demo.get() == i, move || stage(lab, i))),
            )
            .child(transport(lab))
            .child(readout("shaders-clock", move || clock.get()))
            .children(
                (0..DEMOS.len()).map(|i| when(move || lab.demo.get() == i, move || params(lab, i))),
            ),
    )
}
