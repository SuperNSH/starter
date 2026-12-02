//! The model viewer: a built-in OBJ, or one opened from a file, parsed in
//! Rust and drawn on a canvas by the CPU pipeline in `render.rs`, orbited
//! by drag, zoomed by the distance slider, the wheel or a pinch, solid or wireframe, optionally
//! turning on its own, with its mesh's figures and the redraw rate.

use std::cell::Cell;
use std::rc::Rc;
use std::time::Duration;

use nsh_base::theme;
use nsh_core::{
    Bounds, Points,
    file_dialog::FileFilter,
    picker::{FilePickRequest, PickedFile, PickedStatus},
    prelude::*,
};

use crate::store::locale;
use rust_i18n::t;

use super::{
    obj::{MODELS, Mesh, extent, parse},
    render::{Camera, Face, PITCH_LIMIT, project},
    widgets::switch,
    widgets::{action, readout, section, slider_row},
};
use crate::ui;

const NAMES: [&str; 3] = [MODELS[0].0, MODELS[1].0, MODELS[2].0];
/// Radians of turn per point dragged, and per second turning on its own.
const DRAG_TURN: f32 = 0.01;
const SPIN: f32 = 0.6;
const MIN_DISTANCE: f64 = 2.0;
const MAX_DISTANCE: f64 = 12.0;
const WHEEL_ZOOM: f32 = 0.1;
const PIXELS_PER_LINE: f32 = 40.0;
const TICK: Duration = Duration::from_millis(16);
const START: Camera = Camera {
    yaw: 0.6,
    pitch: 0.4,
    distance: 4.0,
};

/// The largest OBJ the viewer opens.
const MAX_FILE: u64 = 8 * 1024 * 1024;

/// What the viewer shows: a built-in model, or an opened file's text (or
/// why it could not be read).
#[derive(Clone, PartialEq)]
enum Source {
    Builtin(usize),
    File(String, Result<String, String>),
}

impl Source {
    fn name(&self) -> &str {
        match self {
            Source::Builtin(at) => MODELS[*at].0,
            Source::File(name, _) => name,
        }
    }

    fn mesh(&self) -> Result<Mesh, String> {
        match self {
            Source::Builtin(at) => parse(MODELS[*at].1),
            Source::File(_, text) => parse(text.as_ref().map_err(Clone::clone)?),
        }
    }
}

/// A picked file as a source: its text, or why it is not one.
fn opened(file: PickedFile) -> Source {
    let text = if file.status == PickedStatus::TooLarge {
        Err(format!("larger than {} MB", MAX_FILE / 1024 / 1024))
    } else {
        String::from_utf8(file.data.bytes().to_vec()).map_err(|_| "not text".to_owned())
    };
    Source::File(file.name, text)
}

/// The mesh's figures: its counts and its extent.
fn describe(name: &str, mesh: &Result<Mesh, String>) -> (String, String) {
    match mesh {
        Ok(m) => {
            let [x, y, z] = extent(m);
            let (x, y, z) = (format!("{x:.2}"), format!("{y:.2}"), format!("{z:.2}"));
            (
                t!(
                    "shaders.model.figures",
                    name = name,
                    vertices = m.vertices.len(),
                    triangles = m.triangles.len()
                )
                .to_string(),
                t!("shaders.model.bounds", x = x, y = y, z = z).to_string(),
            )
        }
        Err(e) => (
            t!("shaders.model.not_parsed", name = name, error = e).to_string(),
            String::new(),
        ),
    }
}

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
    let source = signal(Source::Builtin(0));
    let yaw = signal(START.yaw);
    let pitch = signal(START.pitch);
    let distance = signal(f64::from(START.distance));
    let wireframe = signal(false);
    let spinning = signal(false);
    let size = signal((0.0_f32, 0.0_f32));
    let last = signal((0.0_f32, 0.0_f32));
    let mesh = computed(move || source.with(Source::mesh));
    // Painted frames, counted outside the reactive graph and read each second.
    let painted = Rc::new(Cell::new(0_u32));
    let fps = signal(0_u32);
    {
        let painted = painted.clone();
        set_interval(Duration::from_secs(1), move || fps.set(painted.replace(0)));
    }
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
    let stage = canvas(move || {
        painted.set(painted.get() + 1);
        faces.with(|f| draw(f, wireframe.get()))
    })
    .h(px(height()))
    .rounded(move || theme().radius)
    .border_1()
    .border_color(move || theme().border)
    .bg(move || theme().muted)
    .test_id("shaders-model-view")
    .label("3D model")
    .on_layout(move |frame: &Bounds<Points>| size.set((frame.size.width.0, frame.size.height.0)))
    .on_wheel(move |e: &WheelEvent| {
        let lines = match e.delta {
            WheelDelta::Lines(d) => d.y,
            WheelDelta::Points(d) => d.y.0 / PIXELS_PER_LINE,
        };
        let factor = f64::from((-lines * WHEEL_ZOOM).exp());
        distance.update(|d| *d = (*d * factor).clamp(MIN_DISTANCE, MAX_DISTANCE));
    })
    .on_pinch(move |e: &PinchEvent| {
        let scale = f64::from(1.0 + e.delta.0).max(0.1);
        distance.update(|d| *d = (*d / scale).clamp(MIN_DISTANCE, MAX_DISTANCE));
    })
    .claim_touches(TouchClaim::on_start())
    .keep_touches(true)
    .on_responder_grant(move |e: &ResponderEvent| last.set((e.location.x.0, e.location.y.0)))
    .on_responder_move(move |e: &ResponderEvent| {
        let at = (e.location.x.0, e.location.y.0);
        let from = last.get_untracked();
        last.set(at);
        yaw.update(|y| *y += (at.0 - from.0) * DRAG_TURN);
        pitch.update(|p| *p = (*p + (at.1 - from.1) * DRAG_TURN).clamp(-PITCH_LIMIT, PITCH_LIMIT));
    });
    let figures = computed(move || {
        locale::app_locale();
        source.with(|s| mesh.with(|m| describe(s.name(), m)))
    });
    let owner = Owner::current();
    let open = move || {
        spawn(async move {
            let request = FilePickRequest::new(false, 1)
                .filter(FileFilter::new("Wavefront OBJ", ["obj"]))
                .max_size(MAX_FILE);
            let picked = pick_files(request).await;
            if owner.is_live()
                && let Some(file) = picked.into_iter().next()
            {
                source.set(opened(file));
            }
        });
    };
    let camera_text = computed(move || {
        let deg = |r: f32| r.to_degrees().rem_euclid(360.0).round() as i32;
        let distance = format!("{:.1}", distance.get());
        locale::app_locale();
        t!(
            "shaders.model.camera",
            drawn = faces.with(|f| f.len()),
            yaw = deg(yaw.get()),
            pitch = pitch.get().to_degrees().round() as i32,
            distance = distance
        )
        .to_string()
    });
    section(
        locale::text("shaders.model.title"),
        locale::text("shaders.model.about"),
        view()
            .gap_3()
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_2()
                    .child(ui::tabs::tab_bar(
                        // An opened file selects no built-in tab.
                        move || match source.get() {
                            Source::Builtin(at) => at,
                            Source::File(..) => usize::MAX,
                        },
                        &NAMES,
                        move |i| source.set(Source::Builtin(i)),
                    ))
                    .child(action(locale::text("shaders.model.open"), false, open)),
            )
            .child(stage)
            .child(readout("shaders-model", move || figures.get().0))
            .child(readout("shaders-bounds", move || figures.get().1))
            .child(readout("shaders-fps", move || format!("{} fps", fps.get())))
            .child(readout("shaders-camera", move || camera_text.get()))
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .gap_4()
                    .child(switch("Wireframe", "shaders.model.wireframe", wireframe))
                    .child(switch("Auto-rotate", "shaders.model.auto_rotate", spinning)),
            )
            .child(slider_row(
                "Distance",
                "shaders.model.distance",
                distance,
                MIN_DISTANCE,
                MAX_DISTANCE,
            ))
            .child(view().flex_row().child(action(
                locale::text("shaders.model.reset_camera"),
                false,
                move || {
                    yaw.set(START.yaw);
                    pitch.set(START.pitch);
                    distance.set(f64::from(START.distance));
                },
            ))),
    )
}
