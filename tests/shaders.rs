//! The shaders page's tests, on a manual clock. Headless draws no pixels,
//! so they cover what it can see: each demo's WGSL compiled (its caption
//! is a child of the compiled shader view), the app's clock runs, pauses
//! and changes speed, the controls change their readouts, and the model
//! viewer counts triangles and turns on drag and on its own.

use std::time::Duration;

use nsh_core::{ImageData, Size, picker::PickedFile, prelude::*};
use nsh_engine::{Clock, EngineConfig, Root};
use nsh_starter::showcase::shaders::shaders_page;
use nsh_testing::{DragOptions, Headless};

#[component]
fn PageRoot() -> impl IntoElement {
    shaders_page()
}

fn app() -> Headless {
    Headless::start(EngineConfig {
        viewport: Size::new(px(1024.0), px(2400.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(Root::of::<PageRoot>())
    })
    .expect("the engine starts")
}

/// The page after its first frame (`start` can return before it).
fn started() -> Result<Headless, String> {
    let mut app = app();
    app.wait_for("text:Shader lab")?;
    Ok(app)
}

/// The text of the readout with `prefix`.
fn line(app: &mut Headless, prefix: &str) -> String {
    app.screen()
        .texts()
        .into_iter()
        .find(|t| t.starts_with(prefix))
        .unwrap_or_default()
        .to_owned()
}

#[test]
fn every_demo_compiles_and_shows_its_stage() -> Result<(), String> {
    let mut app = started()?;
    for name in ["Plasma", "Fractal", "Ripple", "Raymarch"] {
        app.press(&format!("text:{name}"))?;
        // The caption mounts only inside a compiled shader view.
        app.wait_for(&format!("text:{name} · WGSL"))?;
        assert!(!app.shows("did not compile"));
    }
    Ok(())
}

#[test]
fn the_clock_runs_pauses_and_restarts() -> Result<(), String> {
    let mut app = started()?;
    app.wait_for("text:t 0.0 s · 1× · playing")?;
    app.run_for(Duration::from_secs(1))?;
    app.wait_for("text:/^t 1\\.0 s · 1×/")?;
    app.press("id:shaders-play >> text:Pause")?;
    app.wait_for("text:/· paused$/")?;
    let paused = line(&mut app, "t ");
    app.run_for(Duration::from_secs(2))?;
    assert_eq!(line(&mut app, "t "), paused);
    app.press("text:Restart")?;
    app.wait_for("text:t 0.0 s · 1× · paused")?;
    Ok(())
}

#[test]
fn speed_scales_the_clock() -> Result<(), String> {
    let mut app = started()?;
    app.wait_for("text:t 0.0 s · 1× · playing")?;
    app.press("text:2×")?;
    app.run_for(Duration::from_secs(1))?;
    app.wait_for("text:/^t 2\\.0 s · 2×/")?;
    Ok(())
}

#[test]
fn a_slider_drag_changes_a_parameter() -> Result<(), String> {
    let mut app = started()?;
    app.wait_for("text:Scale 6")?;
    app.drag(
        "label:Scale",
        point(px(120.0), px(0.0)),
        DragOptions::default(),
    )?;
    let scale = line(&mut app, "Scale ");
    assert_ne!(scale, "Scale 6");
    Ok(())
}

#[test]
fn the_fractal_zooms_pans_and_switches_to_julia() -> Result<(), String> {
    let mut app = started()?;
    app.press("text:Fractal")?;
    app.wait_for("text:Mandelbrot · center -0.500, 0.000 · zoom 1.0×")?;
    app.press("text:Zoom in")?;
    app.wait_for("text:/zoom 1\\.5×$/")?;
    app.drag(
        "id:shader-stage",
        point(px(-80.0), px(0.0)),
        DragOptions::default(),
    )?;
    let moved = line(&mut app, "Mandelbrot");
    assert!(!moved.contains("center -0.500"), "{moved}");
    app.press("label:Julia set")?;
    app.wait_for("text:/^Julia · /")?;
    app.press("text:Reset view")?;
    app.wait_for("text:Julia · center -0.500, 0.000 · zoom 1.0×")?;
    Ok(())
}

#[test]
fn the_ripple_follows_the_touch() -> Result<(), String> {
    let mut app = started()?;
    app.press("text:Ripple")?;
    app.wait_for("text:Touch at 0.50, 0.50")?;
    app.drag(
        "id:shader-stage",
        point(px(100.0), px(40.0)),
        DragOptions::default(),
    )?;
    let touch = line(&mut app, "Touch at");
    assert_ne!(touch, "Touch at 0.50, 0.50");
    Ok(())
}

#[test]
fn the_model_viewer_counts_each_models_triangles() -> Result<(), String> {
    let mut app = started()?;
    app.wait_for("text:Cube · 8 vertices · 12 triangles")?;
    app.wait_for("text:/^drawn 6 · /")?;
    app.press("text:Icosahedron")?;
    app.wait_for("text:Icosahedron · 12 vertices · 20 triangles")?;
    app.press("text:Pyramid")?;
    app.wait_for("text:Pyramid · 5 vertices · 6 triangles")?;
    Ok(())
}

#[test]
fn dragging_orbits_the_camera() -> Result<(), String> {
    let mut app = started()?;
    app.wait_for("text:/yaw 34° · pitch 23° · distance 4\\.0$/")?;
    app.drag(
        "id:shaders-model-view",
        point(px(60.0), px(20.0)),
        DragOptions::default(),
    )?;
    let camera = line(&mut app, "drawn ");
    assert!(!camera.contains("yaw 34°"), "{camera}");
    assert!(!camera.contains("pitch 23°"), "{camera}");
    app.press("text:Reset camera")?;
    app.wait_for("text:/yaw 34° · pitch 23°/")?;
    Ok(())
}

#[test]
fn wireframe_draws_every_face_and_auto_rotate_turns() -> Result<(), String> {
    let mut app = started()?;
    app.wait_for("text:/^drawn 6 · /")?;
    app.press("label:Wireframe")?;
    app.wait_for("text:/^drawn 12 · /")?;
    app.press("label:Auto-rotate")?;
    app.run_for(Duration::from_secs(1))?;
    let camera = line(&mut app, "drawn ");
    assert!(!camera.contains("yaw 34°"), "{camera}");
    Ok(())
}

#[test]
fn the_distance_slider_moves_the_camera() -> Result<(), String> {
    let mut app = started()?;
    app.wait_for("text:/distance 4\\.0$/")?;
    app.drag(
        "label:Distance",
        point(px(150.0), px(0.0)),
        DragOptions::default(),
    )?;
    let camera = line(&mut app, "drawn ");
    assert!(!camera.ends_with("distance 4.0"), "{camera}");
    Ok(())
}

#[test]
fn an_opened_obj_shows_its_figures_and_a_bad_one_its_error() -> Result<(), String> {
    let mut app = started()?;
    let tetra = "v 0 0 0\nv 3 0 0\nv 0 2 0\nv 0 0 1\nf 1 3 2\nf 1 2 4\nf 1 4 3\nf 2 3 4\n";
    let mut answers = vec![
        PickedFile::new("broken.obj", "", ImageData::new(b"v 0 0\n".to_vec())),
        PickedFile::new("tetra.obj", "", ImageData::new(tetra.as_bytes().to_vec())),
    ];
    let mut asked = Vec::new();
    app.on_pick(move |pick| {
        asked.push(format!("{pick:?}"));
        assert!(
            asked[0].contains("obj"),
            "the pick offers OBJ files: {asked:?}"
        );
        answers.pop().into_iter().collect()
    });
    app.wait_for("text:bounds 2.00 × 2.00 × 2.00")?;
    app.press("text:Open OBJ…")?;
    app.wait_for("text:tetra.obj · 4 vertices · 4 triangles")?;
    app.wait_for("text:bounds 3.00 × 2.00 × 1.00")?;
    app.press("text:Open OBJ…")?;
    app.wait_for("text:broken.obj did not parse: line 1: a vertex needs three numbers")?;
    // A built-in tab brings its model back.
    app.press("text:Cube")?;
    app.wait_for("text:Cube · 8 vertices · 12 triangles")?;
    Ok(())
}

#[test]
fn the_frame_rate_follows_the_redraws() -> Result<(), String> {
    let mut app = started()?;
    app.run_for(Duration::from_secs(2))?;
    app.wait_for("id:shaders-fps >> text:0 fps")?;
    app.press("label:Auto-rotate")?;
    app.run_for(Duration::from_secs(2))?;
    let fps: u32 = app
        .screen()
        .texts()
        .into_iter()
        .find_map(|t| t.strip_suffix(" fps")?.parse().ok())
        .unwrap_or(0);
    assert!(
        fps >= 30,
        "turning on its own redraws about 60 times a second: {fps}"
    );
    Ok(())
}
