//! The image editor page's tests, on a manual clock: tools leave history
//! steps that undo and redo, transforms change the document's size, a
//! crop waits for Apply, adjustments preview and bake, the view zooms, and
//! PNGs and JPEGs open through the picker and PNGs save through the save
//! dialog; on a phone's width everything fits.
//! Headless draws no pixels, so the readouts are what is asserted.

use nsh_core::{ImageData, Size, picker::PickedFile, prelude::*};
use nsh_engine::{Clock, EngineConfig, Root};
use nsh_starter::showcase::image_editor::image_editor_page;
use nsh_testing::{DragOptions, Headless};

#[component]
fn PageRoot() -> impl IntoElement {
    image_editor_page()
}

fn app() -> Headless {
    start(1024.0)
}

fn start(width: f32) -> Headless {
    Headless::start(EngineConfig {
        viewport: Size::new(px(width), px(2000.0)),
        clock: Clock::manual(std::time::SystemTime::UNIX_EPOCH),
        ..EngineConfig::new(Root::of::<PageRoot>())
    })
    .expect("the engine starts")
}

/// The size and zoom line under the stage.
fn readout(app: &mut Headless) -> String {
    app.screen()
        .texts()
        .into_iter()
        .find(|t| t.contains(" px · zoom "))
        .unwrap_or_default()
        .to_owned()
}

fn stroke(app: &mut Headless, dx: f32, dy: f32) -> Result<(), String> {
    app.drag(
        "id:editor-canvas",
        point(px(dx), px(dy)),
        DragOptions::default(),
    )
}

#[test]
fn the_page_opens_on_a_generated_image() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^240 × 160 px · zoom/")?;
    app.wait_for("id:editor-history >> text:Generated image")?;
    assert!(!app.screen().enabled("text:Undo")?);
    Ok(())
}

#[test]
fn a_brush_stroke_is_a_step_that_undoes_and_redoes() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^240 × 160 px/")?;
    stroke(&mut app, 60.0, 20.0)?;
    app.wait_for("id:editor-history >> text:Brush")?;
    app.wait_for("text:Brush · step added")?;
    app.press("text:Undo")?;
    app.wait_until("redo enabled", std::time::Duration::from_secs(1), |s| {
        s.enabled("text:Redo").unwrap_or(false)
    })?;
    assert!(!app.screen().enabled("text:Undo")?);
    app.press("text:Redo")?;
    app.wait_until("undo enabled", std::time::Duration::from_secs(1), |s| {
        s.enabled("text:Undo").unwrap_or(false)
    })?;
    assert!(!app.screen().enabled("text:Redo")?);
    Ok(())
}

#[test]
fn shapes_and_fill_each_add_a_step() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^240 × 160 px/")?;
    for (tool, step) in [
        ("Line", "Line"),
        ("Rectangle", "Rectangle"),
        ("Ellipse", "Ellipse"),
    ] {
        app.press(&format!("id:editor-tools >> text:{tool}"))?;
        stroke(&mut app, 50.0, 30.0)?;
        app.wait_for(&format!("id:editor-history >> text:{step}"))?;
    }
    // The shapes start at the center in the first chart color; fill
    // there with another swatch.
    app.press("label:Chart 3")?;
    app.press("id:editor-tools >> text:Fill")?;
    // A tap on a canvas is a touch with no press handler: a short drag.
    stroke(&mut app, 1.0, 0.0)?;
    app.wait_for("id:editor-history >> text:Fill")?;
    Ok(())
}

#[test]
fn rotating_swaps_the_sides_and_flips_keep_them() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^240 × 160 px/")?;
    app.press("text:Rotate right")?;
    app.wait_for("text:/^160 × 240 px/")?;
    app.press("text:Flip H")?;
    app.press("text:Flip V")?;
    app.wait_for("id:editor-history >> text:Flip vertical")?;
    assert!(readout(&mut app).starts_with("160 × 240 px"));
    app.press("text:Rotate left")?;
    app.wait_for("text:/^240 × 160 px/")?;
    Ok(())
}

#[test]
fn a_crop_waits_for_apply_then_shrinks_the_document() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^240 × 160 px/")?;
    app.press("id:editor-tools >> text:Crop")?;
    app.wait_for("text:Drag over the image to crop")?;
    assert!(!app.screen().enabled("text:Apply crop")?);
    stroke(&mut app, 80.0, 50.0)?;
    app.wait_for("text:/^Crop to \\d+ × \\d+$/")?;
    // Nothing changes until Apply.
    assert!(readout(&mut app).starts_with("240 × 160 px"));
    app.press("text:Apply crop")?;
    app.wait_for("id:editor-history >> text:Crop")?;
    let size = readout(&mut app);
    assert!(!size.starts_with("240 × 160"), "{size}");
    Ok(())
}

#[test]
fn a_pending_crop_does_not_survive_a_new_image() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^240 × 160 px/")?;
    app.press("text:Rotate right")?;
    app.wait_for("text:/^160 × 240 px/")?;
    app.press("id:editor-tools >> text:Crop")?;
    // From the center down past row 160, which the new image will not have.
    stroke(&mut app, 60.0, 400.0)?;
    app.wait_for("text:/^Crop to \\d+ × \\d+$/")?;
    app.press("text:New image")?;
    app.wait_for("text:/^240 × 160 px/")?;
    assert!(!app.screen().enabled("text:Apply crop")?);
    Ok(())
}

#[test]
fn going_back_in_the_history_list_keeps_the_later_steps() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^240 × 160 px/")?;
    app.press("text:Rotate right")?;
    app.wait_for("text:/^160 × 240 px/")?;
    app.press("id:editor-history >> text:Generated image")?;
    app.wait_for("text:/^240 × 160 px/")?;
    assert!(app.shows("Rotate right"));
    assert!(app.screen().enabled("text:Redo")?);
    Ok(())
}

#[test]
fn adjustments_preview_compare_and_bake() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Showing after · none")?;
    assert!(!app.screen().enabled("text:Apply adjustments")?);
    app.press("label:Grayscale")?;
    app.wait_for("text:Showing after · grayscale")?;
    app.press("label:Show before")?;
    app.wait_for("text:Showing before · grayscale")?;
    app.press("text:Apply adjustments")?;
    app.wait_for("id:editor-history >> text:Adjust: grayscale")?;
    app.wait_for("text:Showing after · none")?;
    Ok(())
}

#[test]
fn undo_and_redo_bring_the_adjustment_controls_with_the_document() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Showing after · none")?;
    app.press("label:Grayscale")?;
    app.press("text:Apply adjustments")?;
    app.wait_for("id:editor-history >> text:Adjust: grayscale")?;
    app.wait_for("text:Showing after · none")?;
    app.press("text:Undo")?;
    app.wait_for("text:Showing after · grayscale")?;
    app.wait_for("id:editor-status >> text:Undo · Generated image")?;
    app.press("text:Redo")?;
    app.wait_for("text:Showing after · none")?;
    app.wait_for("id:editor-status >> text:Redo · Adjust: grayscale")?;
    Ok(())
}

#[test]
fn a_slider_drag_sets_an_adjustment() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:Brightness 0")?;
    app.drag(
        "label:Brightness",
        point(px(60.0), px(0.0)),
        DragOptions::default(),
    )?;
    app.wait_until(
        "brightness raised",
        std::time::Duration::from_secs(1),
        |s| {
            s.texts().iter().any(|t| {
                t.strip_prefix("Brightness ")
                    .and_then(|v| v.parse::<i32>().ok())
                    .is_some_and(|v| v > 0)
            })
        },
    )?;
    app.wait_for("text:/^Showing after · brightness \\+/")?;
    Ok(())
}

#[test]
fn zoom_buttons_change_the_view_and_fit_restores_it() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^240 × 160 px/")?;
    let fitted = readout(&mut app);
    app.press("text:Zoom in")?;
    let zoomed = readout(&mut app);
    assert_ne!(zoomed, fitted);
    app.press("text:Fit")?;
    assert_eq!(readout(&mut app), fitted);
    Ok(())
}

#[test]
fn export_writes_a_png_where_the_save_dialog_points() -> Result<(), String> {
    let mut app = app();
    let path = std::env::temp_dir().join(format!("nsh-image-editor-{}.png", std::process::id()));
    app.on_pick_save_path(Some(path.clone()))?;
    app.wait_for("text:/^240 × 160 px/")?;
    app.press("text:Export PNG")?;
    app.wait_for("text:/^Saved 240 × 160 PNG/")?;
    let bytes = std::fs::read(&path).map_err(|e| e.to_string())?;
    let _ = std::fs::remove_file(&path);
    assert_eq!(&bytes[1..4], b"PNG");
    assert!(bytes.len() > 240 * 160 * 4);
    Ok(())
}

#[test]
fn a_picked_png_opens_and_anything_else_says_why_not() -> Result<(), String> {
    let mut app = app();
    let photo: &'static [u8] = include_bytes!("../assets/canvas/photo.png");
    let mut answers = vec![
        PickedFile::new("notes.gif", "image/gif", ImageData::new(b"GIF89a".to_vec())),
        PickedFile::new("photo.png", "image/png", ImageData::new(photo)),
    ];
    app.on_pick(move |_| answers.pop().into_iter().collect());
    app.wait_for("text:/^240 × 160 px/")?;
    app.press("text:Open image")?;
    app.wait_for("text:Opened photo.png · 128 × 64")?;
    app.wait_for("text:/^128 × 64 px/")?;
    app.press("text:Open image")?;
    app.wait_for("text:/did not open: not a PNG/")?;
    assert!(readout(&mut app).starts_with("128 × 64 px"));
    Ok(())
}

#[test]
fn copy_summary_puts_the_document_on_the_clipboard() -> Result<(), String> {
    let mut app = app();
    app.wait_for("text:/^240 × 160 px/")?;
    app.press("text:Copy summary")?;
    app.wait_for("text:/^Copied: Image 240 × 160 px/")?;
    let clip = app.screen().clipboard();
    assert!(format!("{clip:?}").contains("240 × 160"), "{clip:?}");
    Ok(())
}

#[test]
fn picked_jpegs_open_baseline_and_progressive_upright() -> Result<(), String> {
    let mut app = app();
    let baseline: &'static [u8] = include_bytes!("fixtures/photo.jpg");
    let progressive: &'static [u8] = include_bytes!("fixtures/photo-progressive.jpg");
    let mut answers = vec![
        PickedFile::new("turned.jpg", "image/jpeg", ImageData::new(progressive)),
        PickedFile::new("photo.jpg", "image/jpeg", ImageData::new(baseline)),
    ];
    app.on_pick(move |_| answers.pop().into_iter().collect());
    app.wait_for("text:/^240 × 160 px/")?;
    app.press("text:Open image")?;
    app.wait_for("text:Opened photo.jpg · 128 × 64")?;
    app.wait_for("id:editor-history >> text:Open photo.jpg")?;
    // Stored 128 × 64 with EXIF orientation 6: it opens a quarter turn right.
    app.press("text:Open image")?;
    app.wait_for("text:Opened turned.jpg · 64 × 128")?;
    app.wait_for("text:/^64 × 128 px/")?;
    Ok(())
}

#[test]
fn on_a_phone_the_rows_wrap_and_the_stage_fits_the_width() -> Result<(), String> {
    const WIDTH: f32 = 390.0;
    let mut app = start(WIDTH);
    app.wait_for("text:/^240 × 160 px/")?;
    let screen = app.screen();
    let stage = screen
        .layout("id:editor-stage")?
        .ok_or("the stage is laid out")?;
    assert!(
        stage.bounds.origin.x.0 >= 0.0 && stage.bounds.right().0 <= WIDTH,
        "the stage spans {:?}",
        stage.bounds
    );
    let wide: Vec<String> = screen
        .layout_nodes()
        .iter()
        .filter(|n| n.bounds.right().0 > WIDTH + 0.5)
        .map(|n| format!("{:?} {:?}", n.test_id, n.bounds))
        .collect();
    assert!(wide.is_empty(), "past the right edge: {wide:#?}");
    // The panels stack under the stage instead of beside it.
    let history = screen
        .layout("id:editor-history")?
        .ok_or("the history is laid out")?;
    assert!(history.bounds.origin.y.0 > stage.bounds.bottom().0);
    // The document is fitted to the stage it got, not a wider one.
    let line = readout(&mut app);
    let zoom: f32 = line
        .rsplit("zoom ")
        .next()
        .and_then(|z| z.trim_end_matches('%').parse().ok())
        .ok_or(format!("a zoom in {line}"))?;
    assert!(240.0 * zoom / 100.0 <= stage.bounds.size.width.0, "{line}");
    Ok(())
}
