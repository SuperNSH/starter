//! The frame: the scene built in a memo, timed on the engine's monotonic
//! clock and counted, and the perf HUD that reads its numbers.

use nsh_base::theme;
use nsh_core::{prelude::*, time};

use super::content::{Board, thousands};
use super::draw::{Palette, View, scene};
use super::state::Stage;
use super::viewport::Lod;

/// What the HUD shows about the last frame.
#[derive(Debug, Clone, Copy, PartialEq)]
pub(crate) struct Stats {
    pub total: usize,
    pub visible: usize,
    pub lod: Lod,
    pub zoom: f32,
    /// The scene's build time, in microseconds.
    pub draw_us: u64,
    pub frames: u64,
}

/// A built scene with its stats.
pub(crate) struct Frame {
    /// Taken by the board canvas, the one reader: a frame of 20,000 notes
    /// is not copied once more per build.
    pub painter: std::cell::Cell<Option<Painter>>,
    pub stats: Stats,
}

/// Every build is a new frame: comparing drawings would cost more than
/// drawing, so the memo always notifies its canvas.
impl PartialEq for Frame {
    fn eq(&self, _: &Self) -> bool {
        false
    }
}

/// The memo of the board's frame: it reads the board, the camera, the
/// view, the selection, the box and the theme.
pub(crate) fn frames(stage: Stage) -> Memo<Frame> {
    let count = stored(0_u64);
    computed(move || {
        let start = time::now();
        let palette = Palette::now();
        let camera = stage.camera.get();
        let size = stage.view.get();
        let band = stage.band.get();
        let selection = stage.selection.get();
        let (painter, visible, total) = stage.board.with(|b: &Board| {
            let view = View {
                camera,
                size,
                selection: &selection,
                band,
            };
            let (p, n) = scene(b, &view, &palette);
            (p, n, b.len())
        });
        let frames = count.with(|c| {
            *c += 1;
            *c
        });
        let draw_us = time::now().saturating_duration_since(start).as_micros() as u64;
        Frame {
            painter: std::cell::Cell::new(Some(painter)),
            stats: Stats {
                total,
                visible,
                lod: Lod::at(camera.zoom),
                zoom: camera.zoom,
                draw_us,
                frames,
            },
        }
    })
}

/// The zoom as the toolbar and HUD print it.
pub(crate) fn zoom_label(zoom: f32) -> String {
    format!("{}%", (zoom * 100.0).round() as i32)
}

fn row(id: &'static str, content: impl Fn() -> String + 'static) -> impl IntoElement {
    text(content)
        .test_id(id)
        .text_xs()
        .font_family(crate::ui::text::mono_family)
        .text_color(move || theme().foreground)
}

/// The HUD: counts, level of detail, zoom and the last build's time.
pub(crate) fn hud(stats: Memo<Stats>, stage: Stage) -> impl IntoElement {
    view()
        .test_id("ic-hud")
        .flex_col()
        .gap_0p5()
        .px_3()
        .py_2()
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().card.opacity(0.92))
        .shadow_sm()
        .child(row("ic-count", move || {
            let s = stats.get();
            format!(
                "{} notes · {} visible",
                thousands(s.total),
                thousands(s.visible)
            )
        }))
        .child(row("ic-lod", move || {
            let s = stats.get();
            format!("LOD {} · zoom {}", s.lod.name(), zoom_label(s.zoom))
        }))
        .child(row("ic-draw", move || {
            let s = stats.get();
            format!(
                "draw {:.2} ms · frame {}",
                s.draw_us as f64 / 1000.0,
                s.frames
            )
        }))
        .child(row("ic-center", move || {
            let (cam, v) = (stage.camera.get(), stage.view.get());
            let c = cam.center(v);
            let flying = if stage.flying() { " · flying" } else { "" };
            format!(
                "center {}, {}{flying}",
                c.0.round() as i32,
                c.1.round() as i32
            )
        }))
}

#[cfg(test)]
mod tests {
    use super::zoom_label;

    #[test]
    fn zoom_prints_as_a_whole_percent() {
        assert_eq!(zoom_label(1.0), "100%");
        assert_eq!(zoom_label(1.25), "125%");
        assert_eq!(zoom_label(0.05), "5%");
    }
}
