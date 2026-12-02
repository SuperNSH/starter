//! The rasterizers the tools paint with, straight into the document's
//! pixels: round stamps along a segment (brush, eraser, line), rectangle
//! and ellipse outlines, and a tolerance flood fill.

use super::doc::Image;

/// A point in document pixels.
pub(crate) type Pt = (f32, f32);

/// A filled disc of `radius` at `c`.
pub(crate) fn stamp(img: &mut Image, c: Pt, radius: f32, color: [u8; 4]) {
    let r = radius.max(0.5);
    let (x0, x1) = ((c.0 - r).floor() as i32, (c.0 + r).ceil() as i32);
    let (y0, y1) = ((c.1 - r).floor() as i32, (c.1 + r).ceil() as i32);
    for y in y0..=y1 {
        for x in x0..=x1 {
            let (dx, dy) = (x as f32 + 0.5 - c.0, y as f32 + 0.5 - c.1);
            if dx * dx + dy * dy <= r * r {
                img.set(x, y, color);
            }
        }
    }
}

/// A round-capped stroke from `a` to `b`, `width` pixels wide: stamps
/// close enough together that no gap shows between them.
pub(crate) fn segment(img: &mut Image, a: Pt, b: Pt, width: f32, color: [u8; 4]) {
    let r = width / 2.0;
    let len = ((b.0 - a.0).powi(2) + (b.1 - a.1).powi(2)).sqrt();
    let steps = (len / (r * 0.5).max(0.5)).ceil().max(1.0) as u32;
    for i in 0..=steps {
        let t = i as f32 / steps as f32;
        stamp(
            img,
            (a.0 + (b.0 - a.0) * t, a.1 + (b.1 - a.1) * t),
            r,
            color,
        );
    }
}

/// The outline of the rectangle two corners span.
pub(crate) fn rect_outline(img: &mut Image, a: Pt, b: Pt, width: f32, color: [u8; 4]) {
    let corners = [a, (b.0, a.1), b, (a.0, b.1)];
    for i in 0..4 {
        segment(img, corners[i], corners[(i + 1) % 4], width, color);
    }
}

/// The outline of the ellipse inscribed in the rectangle two corners span.
pub(crate) fn ellipse_outline(img: &mut Image, a: Pt, b: Pt, width: f32, color: [u8; 4]) {
    let (cx, cy) = ((a.0 + b.0) / 2.0, (a.1 + b.1) / 2.0);
    let (rx, ry) = ((b.0 - a.0).abs() / 2.0, (b.1 - a.1).abs() / 2.0);
    // One segment per few pixels of perimeter keeps the curve smooth.
    let n = ((rx + ry) * std::f32::consts::PI / 3.0).ceil().max(12.0) as u32;
    let at = |i: u32| {
        let t = i as f32 / n as f32 * std::f32::consts::TAU;
        (cx + rx * t.cos(), cy + ry * t.sin())
    };
    for i in 0..n {
        segment(img, at(i), at(i + 1), width, color);
    }
}

/// Fills the region of pixels connected to `seed` (four ways) whose color
/// is within `tolerance` (summed over the channels) of the seed's; returns
/// how many pixels changed.
pub(crate) fn flood_fill(img: &mut Image, seed: Pt, color: [u8; 4], tolerance: u32) -> usize {
    let (sx, sy) = (seed.0.floor() as i32, seed.1.floor() as i32);
    if sx < 0 || sy < 0 || sx as u32 >= img.w || sy as u32 >= img.h {
        return 0;
    }
    let target = img.get(sx as u32, sy as u32);
    if target == color {
        return 0;
    }
    let near = |p: [u8; 4]| {
        p.iter()
            .zip(target.iter())
            .map(|(a, b)| a.abs_diff(*b) as u32)
            .sum::<u32>()
            <= tolerance
    };
    let mut seen = vec![false; (img.w * img.h) as usize];
    let mut stack = vec![(sx as u32, sy as u32)];
    let mut filled = 0;
    while let Some((x, y)) = stack.pop() {
        let i = (y * img.w + x) as usize;
        if seen[i] || !near(img.get(x, y)) {
            continue;
        }
        seen[i] = true;
        img.set(x as i32, y as i32, color);
        filled += 1;
        if x > 0 {
            stack.push((x - 1, y));
        }
        if y > 0 {
            stack.push((x, y - 1));
        }
        if x + 1 < img.w {
            stack.push((x + 1, y));
        }
        if y + 1 < img.h {
            stack.push((x, y + 1));
        }
    }
    filled
}

#[cfg(test)]
mod tests {
    use super::*;

    const INK: [u8; 4] = [9, 9, 9, 255];
    const PAPER: [u8; 4] = [255, 255, 255, 255];

    fn inked(img: &Image) -> usize {
        img.px.chunks(4).filter(|p| *p == INK).count()
    }

    #[test]
    fn a_stamp_is_a_disc() {
        let mut img = Image::filled(20, 20, PAPER);
        stamp(&mut img, (10.0, 10.0), 3.0, INK);
        assert_eq!(img.get(10, 10), INK);
        assert_eq!(img.get(0, 0), PAPER);
        // Roughly πr²: a disc, not its bounding square.
        let n = inked(&img);
        assert!((24..=36).contains(&n), "{n} pixels");
    }

    #[test]
    fn a_segment_leaves_no_gaps() {
        let mut img = Image::filled(40, 10, PAPER);
        segment(&mut img, (2.0, 5.0), (37.0, 5.0), 2.0, INK);
        assert!((2..38).all(|x| img.get(x, 5) == INK));
    }

    #[test]
    fn rect_outline_draws_edges_not_the_inside() {
        let mut img = Image::filled(30, 30, PAPER);
        rect_outline(&mut img, (5.0, 5.0), (25.0, 25.0), 1.0, INK);
        assert_eq!(img.get(15, 5), INK);
        assert_eq!(img.get(5, 15), INK);
        assert_eq!(img.get(15, 15), PAPER);
    }

    #[test]
    fn ellipse_outline_touches_its_box_midpoints() {
        let mut img = Image::filled(40, 30, PAPER);
        ellipse_outline(&mut img, (5.0, 5.0), (35.0, 25.0), 2.0, INK);
        assert_eq!(img.get(35, 15), INK);
        assert_eq!(img.get(20, 5), INK);
        assert_eq!(img.get(20, 15), PAPER);
        assert_eq!(img.get(5, 5), PAPER);
    }

    #[test]
    fn flood_fill_stops_at_a_border() {
        let mut img = Image::filled(20, 20, PAPER);
        rect_outline(&mut img, (4.0, 4.0), (15.0, 15.0), 1.0, INK);
        let red = [200, 0, 0, 255];
        let n = flood_fill(&mut img, (10.0, 10.0), red, 0);
        assert!(n > 0);
        assert_eq!(img.get(10, 10), red);
        assert_eq!(img.get(1, 1), PAPER);
        // Filling with the color already there changes nothing.
        assert_eq!(flood_fill(&mut img, (10.0, 10.0), red, 0), 0);
        assert_eq!(flood_fill(&mut img, (-1.0, 3.0), red, 0), 0);
    }
}
