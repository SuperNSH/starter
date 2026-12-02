//! JPEG in: baseline and progressive files decoded to RGBA by `zune-jpeg`
//! (pure Rust, so the same path runs on the web and on phones), turned
//! upright by their EXIF orientation as cameras write it.

use zune_jpeg::JpegDecoder;
use zune_jpeg::zune_core::{bytestream::ZCursor, colorspace::ColorSpace, options::DecoderOptions};

use super::doc::Image;

/// The most pixels a decoded image may have, as for PNGs.
const MAX_PIXELS: u64 = 4096 * 4096;

type Result<T> = std::result::Result<T, &'static str>;

/// Whether `bytes` start as a JPEG does (the SOI marker, then another).
pub(crate) fn sniff(bytes: &[u8]) -> bool {
    bytes.starts_with(&[0xFF, 0xD8, 0xFF])
}

/// The RGBA image a JPEG's bytes hold, upright.
pub(crate) fn decode(bytes: &[u8]) -> Result<Image> {
    if !sniff(bytes) {
        return Err("not a JPEG");
    }
    let options = DecoderOptions::default()
        .jpeg_set_out_colorspace(ColorSpace::RGBA)
        .set_max_width(16_384)
        .set_max_height(16_384);
    let mut decoder = JpegDecoder::new_with_options(ZCursor::new(bytes), options);
    decoder
        .decode_headers()
        .map_err(|_| "a damaged JPEG header")?;
    let info = decoder.info().ok_or("a damaged JPEG header")?;
    let (w, h) = (u32::from(info.width), u32::from(info.height));
    if w == 0 || h == 0 || u64::from(w) * u64::from(h) > MAX_PIXELS {
        return Err("a JPEG too large to edit");
    }
    let orientation = decoder.exif().map_or(1, |exif| orientation(exif));
    let px = decoder.decode().map_err(|_| "damaged JPEG data")?;
    if px.len() != (w * h * 4) as usize {
        return Err("damaged JPEG data");
    }
    Ok(upright(Image { w, h, px }, orientation))
}

/// The EXIF orientation (1–8) in a TIFF block, or 1 when it has none.
fn orientation(tiff: &[u8]) -> u16 {
    let big = match tiff.get(..2) {
        Some(b"MM") => true,
        Some(b"II") => false,
        _ => return 1,
    };
    let u16_at = |at: usize| {
        tiff.get(at..at + 2).map(|b| {
            let b = [b[0], b[1]];
            if big {
                u16::from_be_bytes(b)
            } else {
                u16::from_le_bytes(b)
            }
        })
    };
    let u32_at = |at: usize| {
        tiff.get(at..at + 4).map(|b| {
            let b = [b[0], b[1], b[2], b[3]];
            if big {
                u32::from_be_bytes(b)
            } else {
                u32::from_le_bytes(b)
            }
        })
    };
    let Some(ifd) = u32_at(4).map(|o| o as usize) else {
        return 1;
    };
    let count = u16_at(ifd).unwrap_or(0) as usize;
    (0..count)
        .map(|i| ifd + 2 + i * 12)
        .find(|&entry| u16_at(entry) == Some(0x0112))
        .and_then(|entry| u16_at(entry + 8))
        .filter(|o| (1..=8).contains(o))
        .unwrap_or(1)
}

/// `img` as stored, turned the way its EXIF orientation says to show it.
fn upright(img: Image, orientation: u16) -> Image {
    match orientation {
        2 => img.flip_h(),
        3 => img.rotate_cw().rotate_cw(),
        4 => img.flip_v(),
        5 => img.rotate_cw().flip_h(),
        6 => img.rotate_cw(),
        7 => img.rotate_ccw().flip_h(),
        8 => img.rotate_ccw(),
        _ => img,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const BASELINE: &[u8] = include_bytes!("../../../tests/fixtures/photo.jpg");
    const PROGRESSIVE: &[u8] = include_bytes!("../../../tests/fixtures/photo-progressive.jpg");

    fn close(a: [u8; 4], b: [u8; 4]) -> bool {
        a.iter().zip(b).all(|(x, y)| x.abs_diff(y) <= 6)
    }

    #[test]
    fn a_baseline_jpeg_decodes_to_its_pixels() {
        let img = decode(BASELINE).expect("decodes");
        assert_eq!((img.w, img.h), (128, 64));
        // Pillow's decode of the same file, within the IDCTs' rounding.
        assert!(
            close(img.get(64, 32), [213, 132, 87, 255]),
            "{:?}",
            img.get(64, 32)
        );
        assert!(
            close(img.get(0, 0), [48, 17, 61, 255]),
            "{:?}",
            img.get(0, 0)
        );
    }

    #[test]
    fn a_progressive_jpeg_decodes_and_turns_upright() {
        // Stored 128 × 64 with orientation 6: shown a quarter turn right.
        let img = decode(PROGRESSIVE).expect("decodes");
        assert_eq!((img.w, img.h), (64, 128));
        let stored = decode(BASELINE).expect("decodes");
        assert!(close(img.get(63 - 32, 64), stored.get(64, 32)));
    }

    #[test]
    fn orientation_reads_both_byte_orders_and_defaults_to_upright() {
        // A TIFF block with one IFD entry: tag 0x0112, SHORT, count 1.
        let entry = |big: bool, value: u16| {
            let fields: [(u32, usize); 7] = [
                (42, 2),
                (8, 4),
                (1, 2),
                (0x0112, 2),
                (3, 2),
                (1, 4),
                (value.into(), 2),
            ];
            let mut t = if big { b"MM".to_vec() } else { b"II".to_vec() };
            for (v, width) in fields {
                let bytes = if big {
                    v.to_be_bytes()
                } else {
                    v.to_le_bytes()
                };
                t.extend_from_slice(if big {
                    &bytes[4 - width..]
                } else {
                    &bytes[..width]
                });
            }
            t.extend_from_slice(&[0, 0]);
            t
        };
        assert_eq!(orientation(&entry(true, 8)), 8);
        assert_eq!(orientation(&entry(false, 3)), 3);
        assert_eq!(orientation(&entry(false, 9)), 1);
        assert_eq!(orientation(b"XX"), 1);
        assert_eq!(orientation(&[]), 1);
    }

    #[test]
    fn anything_else_is_refused() {
        assert_eq!(decode(b"GIF89a"), Err("not a JPEG"));
        assert!(decode(&BASELINE[..20]).is_err());
        assert!(upright(Image::filled(2, 1, [0; 4]), 6).h == 2);
    }
}
