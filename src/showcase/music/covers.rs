use nsh_base::theme;
use nsh_core::{Bounds, Points, canvas::CanvasGradient, prelude::*};

use super::model::AlbumId;

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Motif {
    Rings,
    Stripes,
    Grid,
    Sun,
}

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct CoverSpec {
    pub from: usize,
    pub to: usize,
    pub motif: Motif,
    pub angle: f32,
    pub cx: f32,
    pub cy: f32,
}

fn mix(mut x: u32) -> u32 {
    x = x.wrapping_add(0x9E37_79B9);
    x = (x ^ (x >> 16)).wrapping_mul(0x85EB_CA6B);
    x = (x ^ (x >> 13)).wrapping_mul(0xC2B2_AE35);
    x ^ (x >> 16)
}

pub fn spec(id: AlbumId) -> CoverSpec {
    let h = mix(id);
    let from = (h % 5) as usize;
    let to = (from + 1 + ((h >> 3) % 4) as usize) % 5;
    let motif = [Motif::Rings, Motif::Stripes, Motif::Grid, Motif::Sun][((h >> 6) % 4) as usize];
    CoverSpec {
        from,
        to,
        motif,
        angle: ((h >> 9) % 8) as f32 / 8.0,
        cx: 0.25 + ((h >> 12) % 50) as f32 / 100.0,
        cy: 0.25 + ((h >> 18) % 50) as f32 / 100.0,
    }
}

fn chart(index: usize) -> Hsla {
    let t = theme();
    color([t.chart_1, t.chart_2, t.chart_3, t.chart_4, t.chart_5][index % 5])
}

pub fn paint(id: AlbumId, side: f32) -> Painter {
    let s = spec(id);
    let p = Painter::new();
    if side <= 0.0 {
        return p;
    }
    let (a, b) = (chart(s.from), chart(s.to));
    let turn = s.angle * std::f32::consts::TAU;
    let (dx, dy) = (turn.cos() * side / 2.0, turn.sin() * side / 2.0);
    let mid = side / 2.0;
    let gradient = CanvasGradient::linear(
        point(px(mid - dx), px(mid - dy)),
        point(px(mid + dx), px(mid + dy)),
    )
    .add_color_stop(percentage(0.0), a)
    .add_color_stop(percentage(1.0), b);
    let ink = color(theme().background);
    let p = p.fill_style(gradient).fill_rect(0.0, 0.0, side, side);
    let (x, y) = (s.cx * side, s.cy * side);
    match s.motif {
        Motif::Rings => (1..=4).fold(p.line_width(side * 0.025), |p, i| {
            p.stroke_color(ink.opacity(0.55 - i as f32 * 0.1))
                .begin_path()
                .arc(
                    x,
                    y,
                    side * 0.1 * i as f32,
                    Radians(0.0),
                    Radians(std::f32::consts::TAU),
                )
                .stroke()
        }),
        Motif::Stripes => (0..6).fold(p.fill_color(ink.opacity(0.22)), |p, i| {
            let top = side * (0.1 + i as f32 * 0.15);
            p.fill_rect(0.0, top, side, side * 0.06)
        }),
        Motif::Grid => (0..4).fold(p, |p, i| {
            (0..4).fold(p, |p, j| {
                let r = side * 0.03 * (1.0 + ((i + j) % 3) as f32);
                let (gx, gy) = (side * (0.2 + i as f32 * 0.2), side * (0.2 + j as f32 * 0.2));
                p.fill_color(ink.opacity(0.35))
                    .begin_path()
                    .arc(gx, gy, r, Radians(0.0), Radians(std::f32::consts::TAU))
                    .fill()
            })
        }),
        Motif::Sun => p
            .fill_color(ink.opacity(0.75))
            .begin_path()
            .arc(
                x,
                y,
                side * 0.18,
                Radians(0.0),
                Radians(std::f32::consts::TAU),
            )
            .fill()
            .fill_color(chart(s.from).opacity(0.5))
            .fill_rect(0.0, side * 0.72, side, side * 0.28),
    }
}

pub fn cover(id: AlbumId, name: String) -> impl IntoElement {
    let side = signal(0.0_f32);
    canvas(move || paint(id, side.get()))
        .w_full()
        .aspect_ratio(1.0)
        .rounded(px(8.0))
        .overflow_hidden()
        .label(name)
        .on_layout(move |frame: &Bounds<Points>| side.set(frame.size.width.0))
}

pub fn small_cover(id: impl Fn() -> AlbumId + 'static, side: f32) -> impl IntoElement {
    canvas(move || paint(id(), side))
        .size(px(side))
        .flex_shrink_0()
        .rounded(px(4.0))
        .overflow_hidden()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_cover_is_stable_per_id() {
        assert_eq!(spec(3), spec(3));
        for id in 1..=50 {
            let s = spec(id);
            assert_ne!(s.from, s.to);
            assert!(s.from < 5 && s.to < 5);
            assert!((0.25..0.75).contains(&s.cx) && (0.25..0.75).contains(&s.cy));
        }
    }

    #[test]
    fn the_library_gets_varied_covers() {
        let specs: Vec<_> = (1..=8).map(spec).collect();
        let motifs: std::collections::BTreeSet<_> =
            specs.iter().map(|s| format!("{:?}", s.motif)).collect();
        assert!(motifs.len() >= 3, "{motifs:?}");
        let pairs: std::collections::BTreeSet<_> = specs.iter().map(|s| (s.from, s.to)).collect();
        assert!(pairs.len() >= 5, "{pairs:?}");
    }
}
