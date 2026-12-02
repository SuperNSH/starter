//! Adjustments as pure functions on the buffer: the sliders and switches
//! build an [`Adjust`], and [`apply`] returns a new image, leaving the
//! document as it was until the adjustments are applied.

use super::doc::{Image, Rect};
use super::widgets::tr;

/// Every adjustment at once; the default changes nothing.
#[derive(Clone, Copy, PartialEq, Debug, Default)]
pub(crate) struct Adjust {
    /// -100..100: added light.
    pub brightness: i32,
    /// -100..100: spread around the middle gray.
    pub contrast: i32,
    /// -100..100: -100 is gray, 100 doubles the color.
    pub saturation: i32,
    /// 0..8: the box blur's radius in pixels.
    pub blur: u32,
    pub grayscale: bool,
    pub sepia: bool,
    pub invert: bool,
}

impl Adjust {
    /// Whether it leaves every pixel as it is.
    pub fn is_identity(&self) -> bool {
        *self == Adjust::default()
    }

    /// The adjustments that are on, for the history and the readout.
    pub fn summary(&self) -> String {
        let mut on = Vec::new();
        let signed = |key: &str, v: i32| format!("{} {v:+}", tr(key));
        if self.brightness != 0 {
            on.push(signed("image_editor.adjust.brightness", self.brightness));
        }
        if self.contrast != 0 {
            on.push(signed("image_editor.adjust.contrast", self.contrast));
        }
        if self.saturation != 0 {
            on.push(signed("image_editor.adjust.saturation", self.saturation));
        }
        if self.blur != 0 {
            on.push(format!("{} {}", tr("image_editor.adjust.blur"), self.blur));
        }
        for (flag, key) in [
            (self.grayscale, "image_editor.adjust.grayscale"),
            (self.sepia, "image_editor.adjust.sepia"),
            (self.invert, "image_editor.adjust.invert"),
        ] {
            if flag {
                on.push(tr(key));
            }
        }
        if on.is_empty() {
            tr("image_editor.adjust.none")
        } else {
            on.join(&tr("image_editor.adjust.separator"))
        }
    }
}

fn clamp(v: f32) -> u8 {
    v.round().clamp(0.0, 255.0) as u8
}

/// The image with `a` applied: the blur first (it softens alpha too), then
/// the color steps in a fixed order (brightness, contrast, saturation,
/// grayscale, sepia, invert), which keep alpha.
pub(crate) fn apply(img: &Image, a: &Adjust) -> Image {
    let mut out = if a.blur > 0 {
        box_blur(img, a.blur)
    } else {
        img.clone()
    };
    let bright = a.brightness as f32 * 2.55;
    let c = a.contrast as f32 * 2.55;
    let contrast = (259.0 * (c + 255.0)) / (255.0 * (259.0 - c));
    let sat = 1.0 + a.saturation as f32 / 100.0;
    for p in out.px.chunks_mut(4) {
        let mut rgb = [p[0] as f32, p[1] as f32, p[2] as f32];
        for v in &mut rgb {
            *v = (*v + bright).clamp(0.0, 255.0);
            *v = (contrast * (*v - 128.0) + 128.0).clamp(0.0, 255.0);
        }
        let lum = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
        for v in &mut rgb {
            *v = (lum + (*v - lum) * sat).clamp(0.0, 255.0);
        }
        if a.grayscale {
            let l = 0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2];
            rgb = [l; 3];
        }
        if a.sepia {
            let [r, g, b] = rgb;
            rgb = [
                0.393 * r + 0.769 * g + 0.189 * b,
                0.349 * r + 0.686 * g + 0.168 * b,
                0.272 * r + 0.534 * g + 0.131 * b,
            ];
        }
        if a.invert {
            rgb = rgb.map(|v| 255.0 - v.clamp(0.0, 255.0));
        }
        p[0] = clamp(rgb[0]);
        p[1] = clamp(rgb[1]);
        p[2] = clamp(rgb[2]);
    }
    out
}

/// Writes `src` adjusted into `out` inside `r` only (same sizes): a stroke
/// costs its own box plus the blur's reach, not a pass over every pixel.
pub(crate) fn apply_region(src: &Image, a: &Adjust, out: &mut Image, r: Rect) {
    let (x0, y0) = (r.x.saturating_sub(a.blur), r.y.saturating_sub(a.blur));
    let x1 = (r.x + r.w + a.blur).min(src.w);
    let y1 = (r.y + r.h + a.blur).min(src.h);
    let around = Rect {
        x: x0,
        y: y0,
        w: x1 - x0,
        h: y1 - y0,
    };
    let part = apply(&src.crop(around), a);
    for y in r.y..r.y + r.h {
        for x in r.x..r.x + r.w {
            out.set(x as i32, y as i32, part.get(x - x0, y - y0));
        }
    }
}

/// A separable box blur of `radius`, edges clamped. Colors are weighted by
/// alpha, so a transparent pixel's color does not bleed into its neighbors.
fn box_blur(img: &Image, radius: u32) -> Image {
    let pass = |src: &Image, horizontal: bool| {
        let mut out = src.clone();
        let r = radius as i32;
        let n = (2 * r + 1) as u32;
        for y in 0..src.h {
            for x in 0..src.w {
                let mut sum = [0u32; 4];
                for d in -r..=r {
                    let (sx, sy) = if horizontal {
                        ((x as i32 + d).clamp(0, src.w as i32 - 1) as u32, y)
                    } else {
                        (x, (y as i32 + d).clamp(0, src.h as i32 - 1) as u32)
                    };
                    let [cr, cg, cb, ca] = src.get(sx, sy).map(u32::from);
                    sum[0] += cr * ca;
                    sum[1] += cg * ca;
                    sum[2] += cb * ca;
                    sum[3] += ca;
                }
                let a = sum[3].max(1);
                let px = [sum[0] / a, sum[1] / a, sum[2] / a, sum[3] / n];
                out.set(x as i32, y as i32, px.map(|v| v as u8));
            }
        }
        out
    };
    pass(&pass(img, true), false)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn one(c: [u8; 4]) -> Image {
        Image::filled(1, 1, c)
    }

    fn after(c: [u8; 4], a: Adjust) -> [u8; 4] {
        apply(&one(c), &a).get(0, 0)
    }

    #[test]
    fn a_region_matches_the_whole_pass_inside_it() {
        let src = Image::sample(40, 30);
        let a = Adjust {
            blur: 3,
            contrast: 30,
            ..Adjust::default()
        };
        let whole = apply(&src, &a);
        let mut out = src.clone();
        let r = Rect {
            x: 2,
            y: 5,
            w: 20,
            h: 12,
        };
        apply_region(&src, &a, &mut out, r);
        for y in 0..src.h {
            for x in 0..src.w {
                let inside = (r.x..r.x + r.w).contains(&x) && (r.y..r.y + r.h).contains(&y);
                let want = if inside {
                    whole.get(x, y)
                } else {
                    src.get(x, y)
                };
                assert_eq!(out.get(x, y), want, "{x},{y}");
            }
        }
    }

    #[test]
    fn the_default_changes_nothing() {
        let img = Image::sample(16, 12);
        assert!(Adjust::default().is_identity());
        assert_eq!(apply(&img, &Adjust::default()), img);
        assert_eq!(Adjust::default().summary(), "none");
    }

    #[test]
    fn brightness_adds_light_and_clamps() {
        let up = Adjust {
            brightness: 20,
            ..Adjust::default()
        };
        assert_eq!(after([100, 100, 100, 255], up), [151, 151, 151, 255]);
        assert_eq!(after([250, 0, 0, 255], up)[0], 255);
    }

    #[test]
    fn contrast_spreads_away_from_middle_gray() {
        let more = Adjust {
            contrast: 50,
            ..Adjust::default()
        };
        let [lo, ..] = after([100, 100, 100, 255], more);
        let [hi, ..] = after([160, 160, 160, 255], more);
        assert!(lo < 100 && hi > 160, "{lo} {hi}");
    }

    #[test]
    fn saturation_minus_100_and_grayscale_are_gray() {
        let gray = after(
            [200, 40, 40, 255],
            Adjust {
                saturation: -100,
                ..Adjust::default()
            },
        );
        assert_eq!(gray[0], gray[1]);
        assert_eq!(gray[1], gray[2]);
        let g2 = after(
            [200, 40, 40, 255],
            Adjust {
                grayscale: true,
                ..Adjust::default()
            },
        );
        assert_eq!(gray, g2);
    }

    #[test]
    fn sepia_warms_and_invert_reverses() {
        let s = after(
            [128, 128, 128, 255],
            Adjust {
                sepia: true,
                ..Adjust::default()
            },
        );
        assert!(s[0] > s[1] && s[1] > s[2], "{s:?}");
        let inv = Adjust {
            invert: true,
            ..Adjust::default()
        };
        assert_eq!(after([10, 20, 30, 77], inv), [245, 235, 225, 77]);
    }

    #[test]
    fn blur_spreads_a_dot_and_keeps_the_total() {
        let mut img = Image::filled(9, 9, [0, 0, 0, 255]);
        img.set(4, 4, [255, 255, 255, 255]);
        let b = apply(
            &img,
            &Adjust {
                blur: 1,
                ..Adjust::default()
            },
        );
        assert!(b.get(4, 4)[0] < 255);
        assert!(b.get(3, 3)[0] > 0);
        assert_eq!(b.get(0, 0)[0], 0);
    }

    #[test]
    fn blur_does_not_darken_next_to_transparent_pixels() {
        let mut img = Image::filled(5, 1, [0, 0, 0, 0]);
        img.set(2, 0, [255, 255, 255, 255]);
        let b = apply(
            &img,
            &Adjust {
                blur: 1,
                ..Adjust::default()
            },
        );
        assert_eq!(b.get(2, 0)[..3], [255, 255, 255]);
        assert_eq!(b.get(1, 0)[..3], [255, 255, 255]);
        assert!(b.get(1, 0)[3] > 0 && b.get(1, 0)[3] < 255);
    }

    #[test]
    fn the_summary_names_what_is_on() {
        let a = Adjust {
            brightness: 10,
            blur: 2,
            invert: true,
            ..Adjust::default()
        };
        assert_eq!(a.summary(), "brightness +10, blur 2, invert");
    }
}
