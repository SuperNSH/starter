//! The board element: the canvas that draws the frame memo, and its input.
//! A drag on a note moves the selection, on the empty board pans (or, in
//! Select mode or with Shift, drags out a selection box); a tap selects,
//! a double tap adds a note. The wheel pans, and zooms about the pointer
//! for a mouse wheel or with Control / Command; a touchpad pinch zooms
//! about its position, a touchscreen pinch about the center. Focused, the
//! board takes its keys.

use std::sync::Arc;

use nsh_base::theme;
use nsh_core::{Bounds, Points, keymap::Keystroke, prelude::*};

use super::perf::Frame;
use super::state::{Stage, Tool};
use super::viewport::Rect;

/// The keys the focused board keeps from the platform (arrows would
/// otherwise move the focus or scroll).
const KEYS: [&str; 13] = [
    "plus",
    "minus",
    "shift+plus",
    "0",
    "f",
    "left",
    "right",
    "up",
    "down",
    "delete",
    "backspace",
    "escape",
    "shift+minus",
];

/// What the finger that went down is doing.
#[derive(Debug, Clone, Copy, PartialEq)]
enum Drag {
    Idle,
    Pan,
    Move,
    Band((f32, f32)),
}

fn at(p: Point<Points>) -> (f32, f32) {
    (p.x.0, p.y.0)
}

/// The board canvas over `frames`, wired to `stage`.
pub(crate) fn board(stage: Stage, frames: Memo<Frame>) -> impl IntoElement {
    let drag = stored(Drag::Idle);
    let last = stored((0.0_f32, 0.0_f32));
    // A press after a gesture that already selected or moved is not a tap.
    let pressed_by_gesture = stored(false);
    let pinching = stored(false);
    let wave = animated_value(1.0);
    let me = element_ref();
    let apple = apple_keys();
    let keys: Arc<[Keystroke]> = KEYS
        .iter()
        .filter_map(|k| Keystroke::parse_with(k, apple).ok())
        .collect();
    canvas(move || frames.with(|f| f.painter.take().unwrap_or_default()))
        .test_id("ic-board")
        .label("Note board")
        .flex_1()
        .element_ref(&me)
        .focusable(true)
        .focus(|s| {
            s.outline(px(2.0))
                .outline_offset(px(-2.0))
                .outline_color(move || theme().ring)
        })
        .capture_keys(KeyCapture::Keys(keys))
        .on_key_down(move |e: &KeyEvent| {
            stage.key(e.key.as_ref());
        })
        .on_layout(move |frame: &Bounds<Points>| {
            stage.resize((frame.size.width.0, frame.size.height.0));
        })
        .claim_touches(TouchClaim::on_start())
        .keep_touches(true)
        .on_responder_grant(move |e: &ResponderEvent| {
            me.focus();
            let p = at(e.location);
            last.replace(p);
            let w = stage.camera.get_untracked().to_world(p);
            let hit = stage.board.with_untracked(|b| b.hit(w));
            let shift = e.modifiers.shift;
            let next = match hit {
                // A note already selected keeps the selection for a drag;
                // a click without a drag then narrows it to that note.
                Some(id) => {
                    if !stage.selection.with_untracked(|s| s.contains(&id)) {
                        stage.tap(w, shift);
                        pressed_by_gesture.replace(true);
                    }
                    Drag::Move
                }
                None if shift || stage.tool.get_untracked() == Tool::Select => Drag::Band(p),
                None => Drag::Pan,
            };
            drag.replace(next);
        })
        .on_responder_move(move |e: &ResponderEvent| {
            let p = at(e.location);
            let from = last.replace(p);
            let d = (p.0 - from.0, p.1 - from.1);
            if d == (0.0, 0.0) {
                return;
            }
            pressed_by_gesture.replace(true);
            match drag.get() {
                Drag::Pan => stage.pan_by(d),
                Drag::Move => stage.move_selection(d),
                Drag::Band(start) => stage.band.set(Some(Rect::from_corners(start, p))),
                Drag::Idle => {}
            }
        })
        .on_responder_release(move |e: &ResponderEvent| {
            if let (Drag::Band(_), Some(b)) = (drag.get(), stage.band.get_untracked()) {
                batch(|| {
                    stage.select_band(b, e.modifiers.shift);
                    stage.band.set(None);
                });
            }
            drag.replace(Drag::Idle);
        })
        .on_responder_terminate(move |_: &ResponderEvent| {
            stage.band.set(None);
            drag.replace(Drag::Idle);
        })
        // Every press starts clean; a gesture between its down and the
        // press itself marks it as no tap.
        .on_press_down(move |_: &PressEvent| {
            pressed_by_gesture.replace(false);
        })
        .on_press(move |e: &PressEvent| {
            me.focus();
            let gesture = pressed_by_gesture.replace(false);
            let w = stage.camera.get_untracked().to_world(at(e.position));
            let empty = stage.board.with_untracked(|b| b.hit(w).is_none());
            if e.clicks >= 2 && empty {
                stage.add_at(w);
            } else if !gesture {
                stage.tap(w, e.modifiers.shift);
            }
        })
        .on_wheel(move |e: &WheelEvent| {
            let p = at(e.position);
            match wheel(e.delta, e.modifiers.ctrl || e.modifiers.cmd) {
                Wheel::Zoom(factor) => stage.zoom_at(p, factor),
                Wheel::Pan(by) => stage.pan_by(by),
            }
        })
        .on_pinch(move |e: &PinchEvent| stage.zoom_at(at(e.position), 1.0 + e.delta.0))
        // A touchscreen pinch scales the board natively while the fingers
        // are down; its end folds the scale into the camera.
        .pinch_value(&wave)
        .bind_scale(&wave)
        .on_pinch_start(move |_: &GestureEvent| {
            pinching.replace(true);
        })
        .on_pinch_end(move |_: &GestureEvent| {
            if !pinching.replace(false) {
                return;
            }
            spawn(async move {
                let scale = wave.value().await.max(0.05);
                stage.zoom_by(scale);
                wave.set(1.0);
            });
        })
}

/// What a wheel turn does to the camera.
#[derive(Debug, PartialEq)]
enum Wheel {
    Zoom(f32),
    Pan((f32, f32)),
}

/// Points a mouse wheel's notch pans by.
const LINE: f32 = 40.0;

/// Ctrl or ⌘ zooms (a notch a tenth); otherwise the wheel pans, as the hint says.
fn wheel(delta: WheelDelta, zoom_key: bool) -> Wheel {
    match delta {
        WheelDelta::Lines(d) if zoom_key => Wheel::Zoom(1.1_f32.powf(-d.y)),
        WheelDelta::Lines(d) => Wheel::Pan((-d.x * LINE, -d.y * LINE)),
        WheelDelta::Points(d) if zoom_key => Wheel::Zoom((-d.y.0 * 0.01).exp()),
        WheelDelta::Points(d) => Wheel::Pan((-d.x.0, -d.y.0)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_mouse_wheel_pans_unless_a_zoom_key_is_held() {
        let notch = WheelDelta::Lines(point(0.0, 1.0));
        assert_eq!(wheel(notch, false), Wheel::Pan((-0.0, -LINE)));
        assert!(matches!(wheel(notch, true), Wheel::Zoom(f) if f < 1.0));
    }
}
