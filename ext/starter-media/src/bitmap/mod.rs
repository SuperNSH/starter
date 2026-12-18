//! The image editor's bitmap: the JPEG and PNG codecs, the document
//! operations, the filters and the paint strokes.

mod doc;
mod filters;
mod inflate;
mod jpeg;
mod paint;
mod png;

use nsh_core::prelude::*;

use doc::{Image, Rect};

pub use filters::Adjust;

/// Why an image could not be read or written.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Fault {
    NotJpeg,
    NotPng,
    TooLarge,
    Damaged(&'static str),
}

impl Fault {
    fn code(self) -> &'static str {
        match self {
            Fault::NotJpeg => "NOT_JPEG",
            Fault::NotPng => "NOT_PNG",
            Fault::TooLarge => "TOO_LARGE",
            Fault::Damaged(_) => "DAMAGED",
        }
    }

    fn message(self) -> &'static str {
        match self {
            Fault::NotJpeg => "not a JPEG",
            Fault::NotPng => "not a PNG",
            Fault::TooLarge => "too large to edit",
            Fault::Damaged(message) => message,
        }
    }

    fn js(self) -> JsError {
        JsError::Error(self.message().to_owned()).with_code(self.code())
    }
}

fn colour(v: &[u8]) -> Result<[u8; 4], JsError> {
    <[u8; 4]>::try_from(v)
        .map_err(|_| JsError::Range("a colour is 4 bytes: red, green, blue, alpha".into()))
}

fn wrap(img: Image) -> Bitmap {
    Bitmap { img }
}

/// An RGBA bitmap: a decoded JPEG or PNG, a sample picture, or a blank sheet.
#[class]
pub struct Bitmap {
    img: Image,
}

#[class]
impl Bitmap {
    /// A bitmap of `w` by `h` pixels, every pixel `rgba` (4 bytes).
    pub fn filled(w: u32, h: u32, rgba: Vec<u8>) -> Result<Self, JsError> {
        Ok(wrap(Image::filled(w, h, colour(&rgba)?)))
    }

    /// A sample picture of `w` by `h` pixels: a sky, a sun and hills.
    pub fn sample(w: u32, h: u32) -> Self {
        wrap(Image::sample(w, h))
    }

    /// Decodes a JPEG, turned upright by its EXIF orientation.
    pub fn decode_jpeg(bytes: Vec<u8>) -> Result<Self, JsError> {
        jpeg::decode(&bytes).map(wrap).map_err(Fault::js)
    }

    /// Decodes a PNG (interlaced files are refused).
    pub fn decode_png(bytes: Vec<u8>) -> Result<Self, JsError> {
        png::decode(&bytes).map(wrap).map_err(Fault::js)
    }

    /// The width in pixels.
    #[getter]
    pub fn width(&self) -> u32 {
        self.img.w
    }

    /// The height in pixels.
    #[getter]
    pub fn height(&self) -> u32 {
        self.img.h
    }

    /// The pixel at (`x`, `y`) as 4 bytes: red, green, blue, alpha. Outside the
    /// bitmap it reads as transparent black.
    pub fn get(&self, x: u32, y: u32) -> Vec<u8> {
        if x < self.img.w && y < self.img.h {
            self.img.get(x, y).to_vec()
        } else {
            vec![0; 4]
        }
    }

    /// Sets the pixel at (`x`, `y`); pixels outside the bitmap are ignored.
    pub fn set(&mut self, x: i32, y: i32, rgba: Vec<u8>) -> Result<(), JsError> {
        self.img.set(x, y, colour(&rgba)?);
        Ok(())
    }

    /// The pixels row by row, 4 bytes each.
    pub fn pixels(&self) -> Vec<u8> {
        self.img.px.clone()
    }

    /// The bitmap as a PNG file.
    pub fn png(&self) -> Vec<u8> {
        png::encode(&self.img)
    }

    /// A copy turned a quarter turn clockwise.
    pub fn rotate_cw(&self) -> Self {
        wrap(self.img.rotate_cw())
    }

    /// A copy turned a quarter turn counter-clockwise.
    pub fn rotate_ccw(&self) -> Self {
        wrap(self.img.rotate_ccw())
    }

    /// A copy mirrored left to right.
    pub fn flip_h(&self) -> Self {
        wrap(self.img.flip_h())
    }

    /// A copy mirrored top to bottom.
    pub fn flip_v(&self) -> Self {
        wrap(self.img.flip_v())
    }

    /// A copy of the `w` by `h` rectangle at (`x`, `y`).
    pub fn crop(&self, x: u32, y: u32, w: u32, h: u32) -> Self {
        wrap(self.img.crop(Rect { x, y, w, h }))
    }

    /// A copy scaled down so its longer side is at most `max` pixels.
    pub fn fit_within(&self, max: u32) -> Self {
        wrap(self.img.clone().fit_within(max))
    }

    /// A copy with `adj` applied to every pixel.
    pub fn adjust(&self, adj: Adjust) -> Self {
        wrap(filters::apply(&self.img, &adj))
    }

    /// Applies `adj` in place to the `w` by `h` rectangle at (`x`, `y`), blurring
    /// from the pixels around it.
    pub fn apply_region(&mut self, adj: Adjust, x: u32, y: u32, w: u32, h: u32) {
        let src = self.img.clone();
        filters::apply_region(&src, &adj, &mut self.img, Rect { x, y, w, h });
    }

    /// Stamps a filled disc of `radius` pixels at (`cx`, `cy`).
    pub fn stamp(&mut self, cx: f32, cy: f32, radius: f32, rgba: Vec<u8>) -> Result<(), JsError> {
        paint::stamp(&mut self.img, (cx, cy), radius, colour(&rgba)?);
        Ok(())
    }

    /// Draws a round-capped line of `width` pixels from (`ax`, `ay`) to (`bx`, `by`).
    pub fn segment(
        &mut self,
        ax: f32,
        ay: f32,
        bx: f32,
        by: f32,
        width: f32,
        rgba: Vec<u8>,
    ) -> Result<(), JsError> {
        paint::segment(&mut self.img, (ax, ay), (bx, by), width, colour(&rgba)?);
        Ok(())
    }

    /// Draws the outline of the rectangle between two corners.
    pub fn rect_outline(
        &mut self,
        ax: f32,
        ay: f32,
        bx: f32,
        by: f32,
        width: f32,
        rgba: Vec<u8>,
    ) -> Result<(), JsError> {
        paint::rect_outline(&mut self.img, (ax, ay), (bx, by), width, colour(&rgba)?);
        Ok(())
    }

    /// Draws the outline of the ellipse inscribed in the box between two corners.
    pub fn ellipse_outline(
        &mut self,
        ax: f32,
        ay: f32,
        bx: f32,
        by: f32,
        width: f32,
        rgba: Vec<u8>,
    ) -> Result<(), JsError> {
        paint::ellipse_outline(&mut self.img, (ax, ay), (bx, by), width, colour(&rgba)?);
        Ok(())
    }

    /// Fills the connected area around (`x`, `y`) whose colour is within
    /// `tolerance` (the sum of the four channel differences); returns the pixels filled.
    pub fn flood_fill(
        &mut self,
        x: f32,
        y: f32,
        rgba: Vec<u8>,
        tolerance: u32,
    ) -> Result<usize, JsError> {
        Ok(paint::flood_fill(
            &mut self.img,
            (x, y),
            colour(&rgba)?,
            tolerance,
        ))
    }
}
