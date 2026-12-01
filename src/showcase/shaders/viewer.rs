//! The model viewer: a built-in OBJ parsed in Rust and drawn on a canvas
//! by the CPU pipeline in `render.rs`, orbited by drag, zoomed by the
//! distance slider, solid or wireframe, optionally turning on its own.

use std::time::Duration;

use nsh_base::theme;
use nsh_core::{Bounds, Points, prelude::*};

use super::{
    obj::{MODELS, parse},
    render::{Camera, Face, PITCH_LIMIT, project},
    widgets::{action, readout, section, slider_row},
};
use crate::ui;

const NAMES: [&str; 3] = [MODELS[0].0, MODELS[1].0, MODELS[2].0];
/// Radians of turn per point dragged, and per second turning on its own.
const DRAG_TURN: f32 = 0.01;
const SPIN: f32 = 0.6;
const TICK: Duration = Duration::from_millis(16);
const START: Camera = Camera {
    yaw: 0.6,
    pitch: 0.4,
    distance: 4.0,
};

fn height() -> f32 {
    if is_desktop() { 340.0 } else { 280.0 }
}

/// The faces in paint order: solid ones filled and lit with the first
/// chart color, a wireframe as edges (the hidden ones fainter).
fn draw(faces: &[Face], wireframe: bool) -> Painter {
    let base = color(theme().chart_1);
    let edge = color(theme().foreground);
    let mut p = Painter::new().line_width(1.0);
    for f in faces {
        let [a, b, c] = f.points;
        p = p
            .begin_path()
            .move_to(a.0, a.1)
            .line_to(b.0, b.1)
            .line_to(c.0, c.1)
            .close_path();
        p = if wireframe {
            p.stroke_color(edge.opacity(if f.front { 0.9 } else { 0.25 }))
                .stroke()
        } else {
            let lit = Hsla {
                l: (base.l * (0.35 + 0.75 * f.light)).min(0.95),
                ..base
            };
            // A hairline in the face's own color closes the seams between
            // neighbors that antialiasing leaves.
            p.fill_color(lit).fill().stroke_color(lit).stroke()
        };
    }
    p
}

/// The viewer section.
#[component]
pub(crate) fn ModelViewer() -> impl IntoElement {
    let model = signal(0_usize);
    let yaw = signal(START.yaw);
    let pitch = signal(START.pitch);
    let distance = signal(f64::from(START.distance));
    let wireframe = signal(false);
    let spinning = signal(false);
    let size = signal((0.0_f32, 0.0_f32));
    let last = signal((0.0_f32, 0.0_f32));
    let mesh = computed(move || parse(MODELS[model.get()].1));
    let faces = computed(move || {
        let (w, h) = size.get();
        let cam = Camera {
            yaw: yaw.get(),
            pitch: pitch.get(),
            distance: distance.get() as f32,
        };
        mesh.with(|m| match m {
            Ok(m) if w > 0.0 => project(m, cam, w, h, !wireframe.get()),
            _ => Vec::new(),
        })
    });
    effect(move || {
        if spinning.get() {
            set_interval(TICK, move || {
                yaw.update(|y| *y += SPIN * TICK.as_secs_f32())
            });
        }
    });
    let stage = canvas(move || faces.with(|f| draw(f, wireframe.get())))
        .h(px(height()))
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().muted)
        .test_id("shaders-model-view")
        .label("3D model")
        .on_layout(move |frame: &Bounds<Points>| {
            size.set((frame.size.width.0, frame.size.height.0))
        })
        .claim_touches(TouchClaim::on_start())
        .keep_touches(true)
        .on_responder_grant(move |e: &ResponderEvent| last.set((e.location.x.0, e.location.y.0)))
        .on_responder_move(move |e: &ResponderEvent| {
            let at = (e.location.x.0, e.location.y.0);
            let from = last.get_untracked();
            last.set(at);
            yaw.update(|y| *y += (at.0 - from.0) * DRAG_TURN);
            pitch.update(|p| {
                *p = (*p + (at.1 - from.1) * DRAG_TURN).clamp(-PITCH_LIMIT, PITCH_LIMIT)
            });
        });
    let model_text = computed(move || {
        let name = MODELS[model.get()].0;
        mesh.with(|m| match m {
            Ok(m) => format!(
                "{name} · {} vertices · {} triangles",
                m.vertices.len(),
                m.triangles.len()
            ),
            Err(e) => format!("{name} did not parse: {e}"),
        })
    });
    let camera_text = computed(move || {
        let deg = |r: f32| r.to_degrees().rem_euclid(360.0).round() as i32;
        format!(
            "drawn {} · yaw {}° · pitch {}° · distance {:.1}",
            faces.with(|f| f.len()),
            deg(yaw.get()),
            pitch.get().to_degrees().round() as i32,
            distance.get()
        )
    });
    section(
        "Model viewer",
        "An OBJ parsed in Rust, projected on the CPU, culled, flat shaded and painter-sorted on a canvas",
        view()
            .gap_3()
            .child(ui::tabs::tab_bar(
                move || model.get(),
                &NAMES,
                move |i| model.set(i),
            ))
            .child(stage)
            .child(readout("shaders-model", move || model_text.get()))
            .child(readout("shaders-camera", move || camera_text.get()))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_4()
                    .child(ui::controls::switch_row("Wireframe", wireframe))
                    .child(ui::controls::switch_row("Auto-rotate", spinning)),
            )
            .child(slider_row("Distance", distance, 2.0, 12.0))
            .child(
                view()
                    .flex_row()
                    .child(action("Reset camera", false, move || {
                        yaw.set(START.yaw);
                        pitch.set(START.pitch);
                        distance.set(f64::from(START.distance));
                    })),
            ),
    )
}
