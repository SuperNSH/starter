//! The audio page's painters: the clip's waveform and overview, the
//! level meter, the rolling input waveform and the spectrum.

use std::collections::VecDeque;

use nsh_core::{
    Size,
    canvas::{CanvasTextAlign, CanvasTextBaseline},
    prelude::*,
};

use super::parts::Colors;
use crate::showcase::audio::dsp::meter::SILENCE_DB;
use crate::showcase::audio::dsp::pyramid::Pyramid;
use crate::showcase::audio::live::Live;
use crate::showcase::audio::transport::Transport;

/// Points per drawn waveform column.
const COLUMN_W: f32 = 2.0;

/// The grid step for `span` seconds: the finest that keeps about ten
/// lines on screen.
fn grid_step(span: f64) -> f64 {
    [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1.0, 2.0, 5.0]
        .into_iter()
        .find(|s| span / s <= 10.0)
        .unwrap_or(10.0)
}

/// Columns of `from..to` seconds as envelope and RMS bars, played ones
/// (before `played_to` seconds) in the primary color.
fn columns(
    mut p: Painter,
    pyr: &Pyramid,
    rate: f64,
    (from, to): (f64, f64),
    played_to: f64,
    (w, h): (f32, f32),
    c: Colors,
) -> Painter {
    let n = (w / COLUMN_W).floor().max(1.0) as usize;
    let mid = h / 2.0;
    let scale = mid * 0.92;
    let span = to - from;
    for (i, col) in pyr.columns(from * rate, to * rate, n).iter().enumerate() {
        if col.is_empty() {
            continue;
        }
        let x = i as f32 * COLUMN_W;
        let t = from + span * (i as f64 + 0.5) / n as f64;
        let ink = if t <= played_to { c.primary } else { c.muted };
        let (top, bottom) = (mid - col.max * scale, mid - col.min * scale);
        let rms = col.rms() * scale;
        p = p
            .fill_color(ink.opacity(0.4))
            .fill_rect(x, top, COLUMN_W - 0.5, (bottom - top).max(1.0))
            .fill_color(ink)
            .fill_rect(x, mid - rms, COLUMN_W - 0.5, (rms * 2.0).max(1.0));
    }
    p
}

/// The main waveform: grid and times, selection or loop, the columns,
/// and the playhead.
pub fn waveform(pyr: &Pyramid, rate: f64, t: &Transport, w: f32, h: f32) -> Painter {
    let c = Colors::now();
    let mut p = Painter::new();
    if w <= 0.0 {
        return p;
    }
    let (from, to) = (t.view_start, t.view_start + t.visible());
    let step = grid_step(to - from);
    let mut g = (from / step).ceil() * step;
    p = p
        .font("10px system-ui")
        .text_align(CanvasTextAlign::Left)
        .text_baseline(CanvasTextBaseline::Top);
    while g < to {
        let x = t.x_of(g, w);
        p = p
            .fill_color(c.border)
            .fill_rect(x, 0.0, 1.0, h)
            .fill_color(c.muted)
            .fill_text(&format!("{}", (g * 100.0).round() / 100.0), x + 3.0, 2.0);
        g += step;
    }
    p = p.fill_color(c.border).fill_rect(0.0, h / 2.0, w, 1.0);
    if let Some((a, b)) = t.selection {
        let (xa, xb) = (t.x_of(a, w).max(0.0), t.x_of(b, w).min(w));
        let tint = if t.looping { c.accent } else { c.primary };
        if xb > xa {
            p = p
                .fill_color(tint.opacity(0.14))
                .fill_rect(xa, 0.0, xb - xa, h)
                .fill_color(tint)
                .fill_rect(xa, 0.0, 1.5, h)
                .fill_rect(xb - 1.5, 0.0, 1.5, h);
        }
    }
    p = columns(p, pyr, rate, (from, to), t.position, (w, h), c);
    let x = t.x_of(t.position, w);
    if (0.0..=w).contains(&x) {
        p = p.fill_color(c.foreground).fill_rect(x - 1.0, 0.0, 2.0, h);
    }
    p
}

/// The whole clip, small: the window the waveform shows, the selection
/// and the playhead.
pub fn overview(pyr: &Pyramid, rate: f64, t: &Transport, w: f32, h: f32) -> Painter {
    let c = Colors::now();
    if w <= 0.0 {
        return Painter::new();
    }
    let x_of = |s: f64| (s / t.duration) as f32 * w;
    let mut p = columns(
        Painter::new(),
        pyr,
        rate,
        (0.0, t.duration),
        t.position,
        (w, h),
        c,
    );
    if let Some((a, b)) = t.selection {
        p = p
            .fill_color(c.primary.opacity(0.14))
            .fill_rect(x_of(a), 0.0, x_of(b) - x_of(a), h);
    }
    let (va, vb) = (x_of(t.view_start), x_of(t.view_start + t.visible()));
    p.stroke_color(c.foreground.opacity(0.6))
        .line_width(1.5)
        .stroke_rect(Bounds::new(
            point(px(va + 0.75), px(0.75)),
            Size::new(px((vb - va - 1.5).max(1.0)), px(h - 1.5)),
        ))
        .fill_color(c.foreground)
        .fill_rect(x_of(t.position) - 1.0, 0.0, 2.0, h)
}

/// The fraction of the meter a level fills.
fn meter_x(db: f32, w: f32) -> f32 {
    ((db - SILENCE_DB) / -SILENCE_DB).clamp(0.0, 1.0) * w
}

/// The meter: zones under the level (green, amber past -18, red past
/// -6 dBFS), the RMS solid, the peak lighter, the held peak a line.
pub fn meter(live: &Live, w: f32, h: f32) -> Painter {
    let c = Colors::now();
    let m = live.meter;
    let zones = [
        (SILENCE_DB, -18.0, c.success),
        (-18.0, -6.0, c.warning),
        (-6.0, 0.0, c.danger),
    ];
    let mut p = Painter::new();
    for (from, to, ink) in zones {
        let (a, b) = (meter_x(from, w), meter_x(to, w));
        let peak = meter_x(m.peak_db, w).clamp(a, b);
        let rms = meter_x(m.rms_db, w).clamp(a, b);
        p = p
            .fill_color(ink.opacity(0.12))
            .fill_rect(a, 0.0, b - a, h)
            .fill_color(ink.opacity(0.45))
            .fill_rect(a, 0.0, peak - a, h)
            .fill_color(ink)
            .fill_rect(a, 0.0, rms - a, h);
    }
    let held = meter_x(m.held_db, w);
    p.fill_color(c.foreground)
        .fill_rect((held - 2.0).max(0.0), 0.0, 2.0, h)
}

/// The last seconds of input, newest at the right.
pub fn rolling(cols: &VecDeque<(f32, f32)>, capacity: usize, w: f32, h: f32) -> Painter {
    let c = Colors::now();
    let mid = h / 2.0;
    let mut p = Painter::new()
        .fill_color(c.border)
        .fill_rect(0.0, mid, w, 1.0);
    let per = w / capacity as f32;
    let offset = capacity - cols.len();
    p = p.fill_color(c.primary);
    for (i, &(lo, hi)) in cols.iter().enumerate() {
        let x = (offset + i) as f32 * per;
        let (top, bottom) = (mid - hi * mid * 0.95, mid - lo * mid * 0.95);
        p = p.fill_rect(x, top, per.max(0.75), (bottom - top).max(1.0));
    }
    p
}

/// The spectrum as bars or as a line over a filled area, with frequency
/// marks along the bottom.
pub fn spectrum(bands: &[f32], line: bool, marks: &[(usize, &str)], w: f32, h: f32) -> Painter {
    let c = Colors::now();
    let n = bands.len().max(1) as f32;
    let slot = w / n;
    let base = h - 14.0;
    let mut p = Painter::new()
        .fill_color(c.border)
        .fill_rect(0.0, base, w, 1.0)
        .font("10px system-ui")
        .text_baseline(CanvasTextBaseline::Bottom)
        .text_align(CanvasTextAlign::Center);
    for &(band, label) in marks {
        p = p
            .fill_color(c.muted)
            .fill_text(label, (band as f32 + 0.5) * slot, h);
    }
    if line {
        let y = |v: f32| base - v * (base - 4.0);
        p = p
            .fill_color(c.primary.opacity(0.18))
            .begin_path()
            .move_to(0.0, base);
        for (i, &v) in bands.iter().enumerate() {
            p = p.line_to((i as f32 + 0.5) * slot, y(v));
        }
        p = p.line_to(w, base).close_path().fill();
        p = p.stroke_color(c.primary).line_width(2.0).begin_path();
        for (i, &v) in bands.iter().enumerate() {
            let x = (i as f32 + 0.5) * slot;
            p = if i == 0 {
                p.move_to(x, y(v))
            } else {
                p.line_to(x, y(v))
            };
        }
        return p.stroke();
    }
    for (i, &v) in bands.iter().enumerate() {
        let bar = v * (base - 4.0);
        p = p.fill_color(c.primary.opacity(0.35 + 0.65 * v)).fill_rect(
            i as f32 * slot + 1.0,
            base - bar,
            (slot - 2.0).max(1.0),
            bar,
        );
    }
    p
}

#[cfg(test)]
mod tests {
    use super::grid_step;

    #[test]
    fn the_grid_keeps_about_ten_lines() {
        assert_eq!(grid_step(6.0), 1.0);
        assert_eq!(grid_step(0.4), 0.05);
        assert_eq!(grid_step(0.05), 0.01);
    }
}
