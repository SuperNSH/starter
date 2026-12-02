//! Where the floater sits, and the CPU load it shows: pure numbers.

/// A rectangle in AppKit's screen coordinates (origin bottom left).
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct Frame {
    pub x: f64,
    pub y: f64,
    pub w: f64,
    pub h: f64,
}

/// What the floater knows of its screen: its frame, the menu bar's
/// thickness, and the notch's left and right edges when it has one
/// (`auxiliaryTopLeftArea`'s right, `auxiliaryTopRightArea`'s left).
#[derive(Clone, Copy, Debug, PartialEq)]
pub(crate) struct Screen {
    pub frame: Frame,
    pub menu_bar: f64,
    pub notch: Option<(f64, f64)>,
}

/// The open strip's size.
const OPEN_W: f64 = 420.0;
const OPEN_H: f64 = 86.0;
/// The folded pill's width on a Mac with no notch.
const PILL_W: f64 = 180.0;

/// Where the floater sits folded and open: folded over the notch (or a
/// pill under the menu bar), open as a strip hanging from the top edge.
pub(crate) fn frames(screen: Screen) -> (Frame, Frame) {
    let f = screen.frame;
    let top = f.y + f.h;
    let bar = screen.menu_bar.max(24.0);
    let folded = match screen.notch {
        Some((left, right)) if right > left => Frame {
            x: left,
            y: top - bar,
            w: right - left,
            h: bar,
        },
        _ => Frame {
            x: f.x + (f.w - PILL_W) / 2.0,
            y: top - bar - 28.0,
            w: PILL_W,
            h: 28.0,
        },
    };
    let w = OPEN_W.max(folded.w + 160.0).min(f.w);
    let h = OPEN_H + if screen.notch.is_some() { bar } else { 0.0 };
    let open = Frame {
        x: folded.x + folded.w / 2.0 - w / 2.0,
        y: folded.y + folded.h - h,
        w,
        h,
    };
    (folded, open)
}

/// The CPU's busy share between two `(busy, total)` tick counts, 0 to 100.
pub(crate) fn cpu_percent(before: (u64, u64), now: (u64, u64)) -> Option<f32> {
    let busy = now.0.checked_sub(before.0)?;
    let total = now.1.checked_sub(before.1)?;
    (total > 0).then(|| (busy as f32 * 100.0 / total as f32).clamp(0.0, 100.0))
}

#[cfg(test)]
mod tests {
    use super::*;

    const SCREEN: Frame = Frame {
        x: 0.0,
        y: 0.0,
        w: 1512.0,
        h: 982.0,
    };

    #[test]
    fn folded_it_covers_the_notch_and_open_it_hangs_centered_below() {
        let (folded, open) = frames(Screen {
            frame: SCREEN,
            menu_bar: 37.0,
            notch: Some((662.0, 850.0)),
        });
        assert_eq!(
            folded,
            Frame {
                x: 662.0,
                y: 945.0,
                w: 188.0,
                h: 37.0
            }
        );
        assert_eq!(open.y + open.h, 982.0);
        assert_eq!(open.x + open.w / 2.0, 756.0);
        assert_eq!(open.h, 86.0 + 37.0);
    }

    #[test]
    fn without_a_notch_it_is_a_pill_under_the_menu_bar() {
        let (folded, open) = frames(Screen {
            frame: SCREEN,
            menu_bar: 24.0,
            notch: None,
        });
        assert_eq!(folded.x + folded.w / 2.0, 756.0);
        assert_eq!(folded.y + folded.h, 982.0 - 24.0);
        assert_eq!(open.y + open.h, folded.y + folded.h);
        assert_eq!(open.w, 420.0);
    }

    #[test]
    fn the_cpu_load_is_the_busy_share_of_the_ticks_between() {
        assert_eq!(cpu_percent((100, 1000), (150, 1200)), Some(25.0));
        assert_eq!(cpu_percent((100, 1000), (100, 1000)), None);
        assert_eq!(cpu_percent((100, 1000), (50, 900)), None);
    }
}
