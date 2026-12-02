//! The document: a straight RGBA pixel buffer held in Rust, the generated
//! starting picture, and the transforms that reshape it (rotate, flip,
//! crop, fit).

use std::sync::Arc;

/// An RGBA image: `w * h * 4` bytes, rows top to bottom.
#[derive(Clone, PartialEq, Eq, Debug)]
pub(crate) struct Image {
    pub w: u32,
    pub h: u32,
    pub px: Vec<u8>,
}

/// A rectangle of whole pixels inside an image.
#[derive(Clone, Copy, PartialEq, Debug)]
pub(crate) struct Rect {
    pub x: u32,
    pub y: u32,
    pub w: u32,
    pub h: u32,
}

impl Rect {
    /// The rectangle two dragged corners span, clamped to a `w` × `h`
    /// image; `None` when less than two pixels remain on a side.
    pub fn spanning(a: (f32, f32), b: (f32, f32), w: u32, h: u32) -> Option<Rect> {
        let clamp = |v: f32, max: u32| v.round().clamp(0.0, max as f32) as u32;
        let (x0, x1) = (clamp(a.0.min(b.0), w), clamp(a.0.max(b.0), w));
        let (y0, y1) = (clamp(a.1.min(b.1), h), clamp(a.1.max(b.1), h));
        (x1 - x0 >= 2 && y1 - y0 >= 2).then_some(Rect {
            x: x0,
            y: y0,
            w: x1 - x0,
            h: y1 - y0,
        })
    }
}

/// An image shared with the `image` element without copying its bytes.
pub(crate) struct Pixels(pub Arc<Image>);

impl AsRef<[u8]> for Pixels {
    fn as_ref(&self) -> &[u8] {
        &self.0.px
    }
}

/// The RGB of a hue (degrees), saturation and lightness (0..1): the
/// generated picture's colors are computed, not written down.
pub(crate) fn hsl_rgb(h: f32, s: f32, l: f32) -> [u8; 3] {
    let c = (1.0 - (2.0 * l - 1.0).abs()) * s;
    let hp = (h.rem_euclid(360.0)) / 60.0;
    let x = c * (1.0 - (hp % 2.0 - 1.0).abs());
    let (r, g, b) = match hp as u32 {
        0 => (c, x, 0.0),
        1 => (x, c, 0.0),
        2 => (0.0, c, x),
        3 => (0.0, x, c),
        4 => (x, 0.0, c),
        _ => (c, 0.0, x),
    };
    let m = l - c / 2.0;
    let to = |v: f32| ((v + m) * 255.0).round().clamp(0.0, 255.0) as u8;
    [to(r), to(g), to(b)]
}

impl Image {
    /// A `w` × `h` image of one color.
    pub fn filled(w: u32, h: u32, color: [u8; 4]) -> Image {
        Image {
            w,
            h,
            px: color.repeat((w * h) as usize),
        }
    }

    fn at(&self, x: u32, y: u32) -> usize {
        ((y * self.w + x) * 4) as usize
    }

    /// The pixel at `x`, `y`.
    pub fn get(&self, x: u32, y: u32) -> [u8; 4] {
        let i = self.at(x, y);
        [self.px[i], self.px[i + 1], self.px[i + 2], self.px[i + 3]]
    }

    /// Sets the pixel at `x`, `y`; outside the image nothing happens.
    pub fn set(&mut self, x: i32, y: i32, c: [u8; 4]) {
        if x >= 0 && y >= 0 && (x as u32) < self.w && (y as u32) < self.h {
            let i = self.at(x as u32, y as u32);
            self.px[i..i + 4].copy_from_slice(&c);
        }
    }

    /// The generated picture the editor opens with: a dusk sky, a sun and
    /// two rows of hills, so every filter has gradients and edges to show.
    pub fn sample(w: u32, h: u32) -> Image {
        let mut img = Image::filled(w, h, [0, 0, 0, 255]);
        let (fw, fh) = (w as f32, h as f32);
        let sun = (fw * 0.68, fh * 0.42, fh * 0.16);
        for y in 0..h {
            for x in 0..w {
                let (fx, fy) = (x as f32, y as f32);
                let t = fy / fh;
                let mut rgb = hsl_rgb(220.0 + 120.0 * t, 0.65, 0.30 + 0.35 * t);
                let d = ((fx - sun.0).powi(2) + (fy - sun.1).powi(2)).sqrt();
                if d < sun.2 {
                    rgb = hsl_rgb(42.0, 0.95, 0.62 + 0.2 * (1.0 - d / sun.2));
                }
                let far = fh * (0.62 + 0.06 * (fx / fw * 7.0).sin());
                let near = fh * (0.78 + 0.07 * (fx / fw * 4.0 + 1.3).sin());
                if fy > near {
                    rgb = hsl_rgb(140.0, 0.45, 0.22 + 0.1 * ((fy - near) / fh));
                } else if fy > far {
                    rgb = hsl_rgb(160.0, 0.35, 0.34);
                }
                img.set(x as i32, y as i32, [rgb[0], rgb[1], rgb[2], 255]);
            }
        }
        img
    }

    /// The image turned a quarter turn clockwise.
    pub fn rotate_cw(&self) -> Image {
        let mut out = Image::filled(self.h, self.w, [0; 4]);
        for y in 0..self.h {
            for x in 0..self.w {
                out.set((self.h - 1 - y) as i32, x as i32, self.get(x, y));
            }
        }
        out
    }

    /// The image turned a quarter turn counter-clockwise.
    pub fn rotate_ccw(&self) -> Image {
        let mut out = Image::filled(self.h, self.w, [0; 4]);
        for y in 0..self.h {
            for x in 0..self.w {
                out.set(y as i32, (self.w - 1 - x) as i32, self.get(x, y));
            }
        }
        out
    }

    /// The image mirrored left to right.
    pub fn flip_h(&self) -> Image {
        let mut out = self.clone();
        for y in 0..self.h {
            for x in 0..self.w {
                out.set((self.w - 1 - x) as i32, y as i32, self.get(x, y));
            }
        }
        out
    }

    /// The image mirrored top to bottom.
    pub fn flip_v(&self) -> Image {
        let mut out = self.clone();
        for y in 0..self.h {
            for x in 0..self.w {
                out.set(x as i32, (self.h - 1 - y) as i32, self.get(x, y));
            }
        }
        out
    }

    /// The part of the image inside `r`, which must lie within it.
    pub fn crop(&self, r: Rect) -> Image {
        let mut out = Image::filled(r.w, r.h, [0; 4]);
        for y in 0..r.h {
            for x in 0..r.w {
                out.set(x as i32, y as i32, self.get(r.x + x, r.y + y));
            }
        }
        out
    }

    /// The image shrunk (nearest pixel) so its longer side is at most
    /// `max`; an image that fits is returned as it is.
    pub fn fit_within(self, max: u32) -> Image {
        let long = self.w.max(self.h);
        if long <= max {
            return self;
        }
        let w = (self.w * max / long).max(1);
        let h = (self.h * max / long).max(1);
        let mut out = Image::filled(w, h, [0; 4]);
        for y in 0..h {
            for x in 0..w {
                out.set(x as i32, y as i32, self.get(x * self.w / w, y * self.h / h));
            }
        }
        out
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A 3 × 2 image whose pixels are numbered 0..6 in the red channel.
    fn numbered() -> Image {
        let mut img = Image::filled(3, 2, [0, 0, 0, 255]);
        for i in 0..6 {
            img.set(i % 3, i / 3, [i as u8, 0, 0, 255]);
        }
        img
    }

    fn reds(img: &Image) -> Vec<u8> {
        img.px.chunks(4).map(|p| p[0]).collect()
    }

    #[test]
    fn rotating_clockwise_swaps_the_sides_and_moves_corners() {
        let r = numbered().rotate_cw();
        assert_eq!((r.w, r.h), (2, 3));
        assert_eq!(reds(&r), vec![3, 0, 4, 1, 5, 2]);
        assert_eq!(numbered().rotate_cw().rotate_ccw(), numbered());
    }

    #[test]
    fn four_quarter_turns_are_the_identity() {
        let img = numbered();
        let back = img.rotate_cw().rotate_cw().rotate_cw().rotate_cw();
        assert_eq!(back, img);
    }

    #[test]
    fn flips_mirror_rows_and_columns() {
        assert_eq!(reds(&numbered().flip_h()), vec![2, 1, 0, 5, 4, 3]);
        assert_eq!(reds(&numbered().flip_v()), vec![3, 4, 5, 0, 1, 2]);
        assert_eq!(numbered().flip_h().flip_h(), numbered());
    }

    #[test]
    fn crop_keeps_the_inside_of_the_rect() {
        let c = numbered().crop(Rect {
            x: 1,
            y: 0,
            w: 2,
            h: 2,
        });
        assert_eq!((c.w, c.h), (2, 2));
        assert_eq!(reds(&c), vec![1, 2, 4, 5]);
    }

    #[test]
    fn a_dragged_rect_is_normalized_and_clamped() {
        let r = Rect::spanning((50.0, 40.0), (-5.0, 10.0), 30, 30).expect("a rect");
        assert_eq!(
            r,
            Rect {
                x: 0,
                y: 10,
                w: 30,
                h: 20
            }
        );
        assert_eq!(Rect::spanning((3.0, 3.0), (4.0, 9.0), 30, 30), None);
    }

    #[test]
    fn fitting_shrinks_only_large_images() {
        let big = Image::filled(400, 100, [1, 2, 3, 4]).fit_within(200);
        assert_eq!((big.w, big.h), (200, 50));
        assert_eq!(big.get(10, 10), [1, 2, 3, 4]);
        assert_eq!(numbered().fit_within(10), numbered());
    }

    #[test]
    fn the_sample_has_sky_and_hills() {
        let img = Image::sample(60, 40);
        assert_eq!(img.px.len(), 60 * 40 * 4);
        assert_ne!(img.get(2, 2), img.get(2, 38));
        assert!(img.px.chunks(4).all(|p| p[3] == 255));
    }
}
