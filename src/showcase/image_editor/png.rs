//! PNG in and out: decoding non-interlaced PNGs of every color type to
//! RGBA (what a picked file arrives as), and encoding the document as a
//! PNG of stored (uncompressed) DEFLATE blocks for export.

use super::{doc::Image, inflate};

const SIGNATURE: [u8; 8] = [0x89, b'P', b'N', b'G', 0x0d, 0x0a, 0x1a, 0x0a];

/// The most pixels a decoded image may have (the buffer stays in memory
/// three times over: document, adjusted preview, history).
const MAX_PIXELS: u64 = 4096 * 4096;

type Result<T> = std::result::Result<T, &'static str>;

struct Header {
    w: u32,
    h: u32,
    depth: u8,
    color: u8,
}

impl Header {
    fn channels(&self) -> Result<usize> {
        match self.color {
            0 | 3 => Ok(1),
            2 => Ok(3),
            4 => Ok(2),
            6 => Ok(4),
            _ => Err("an unknown PNG color type"),
        }
    }
}

/// The RGBA image a PNG's bytes hold.
pub(crate) fn decode(bytes: &[u8]) -> Result<Image> {
    if bytes.get(..8) != Some(&SIGNATURE[..]) {
        return Err("not a PNG");
    }
    let (mut header, mut palette, mut alpha, mut idat) = (None, Vec::new(), Vec::new(), Vec::new());
    let mut at = 8;
    while at + 12 <= bytes.len() {
        let len = u32::from_be_bytes(bytes[at..at + 4].try_into().unwrap_or_default()) as usize;
        let kind = &bytes[at + 4..at + 8];
        let body = bytes
            .get(at + 8..at + 8 + len)
            .ok_or("a PNG chunk ends early")?;
        match kind {
            b"IHDR" if len >= 13 => {
                if body[12] != 0 {
                    return Err("interlaced PNGs do not open here");
                }
                header = Some(Header {
                    w: u32::from_be_bytes([body[0], body[1], body[2], body[3]]),
                    h: u32::from_be_bytes([body[4], body[5], body[6], body[7]]),
                    depth: body[8],
                    color: body[9],
                });
            }
            b"PLTE" => palette = body.to_vec(),
            b"tRNS" => alpha = body.to_vec(),
            b"IDAT" => idat.extend_from_slice(body),
            b"IEND" => break,
            _ => {}
        }
        at += 12 + len;
    }
    let hd = header.ok_or("a PNG without a header")?;
    if hd.w == 0 || hd.h == 0 || u64::from(hd.w) * u64::from(hd.h) > MAX_PIXELS {
        return Err("a PNG too large to edit");
    }
    let channels = hd.channels()?;
    let bits = channels * hd.depth as usize;
    if !matches!(hd.depth, 1 | 2 | 4 | 8 | 16) || (hd.depth < 8 && channels != 1) {
        return Err("an unsupported PNG bit depth");
    }
    let stride = (hd.w as usize * bits).div_ceil(8);
    // Each row is its filter byte and `stride` bytes: no more is needed.
    let raw = inflate::zlib(&idat, (stride + 1) * hd.h as usize)?;
    let bpp = bits.div_ceil(8);
    let rows = unfilter(&raw, stride, bpp, hd.h as usize)?;
    let mut img = Image::filled(hd.w, hd.h, [0; 4]);
    for y in 0..hd.h as usize {
        let row = &rows[y * stride..(y + 1) * stride];
        for x in 0..hd.w as usize {
            let sample = |c: usize| -> u16 {
                match hd.depth {
                    16 => u16::from_be_bytes([
                        row[(x * channels + c) * 2],
                        row[(x * channels + c) * 2 + 1],
                    ]),
                    8 => row[x * channels + c] as u16,
                    d => {
                        let bit = x * d as usize;
                        let v = (row[bit / 8] >> (8 - d as usize - bit % 8)) & ((1 << d) - 1);
                        v as u16
                    }
                }
            };
            // Samples scaled to 8 bits; palette indexes are not.
            let scale = |v: u16| match hd.depth {
                16 => (v >> 8) as u8,
                8 => v as u8,
                d => (v * 255 / ((1 << d) - 1)) as u8,
            };
            // tRNS names one gray or RGB sample value that is transparent.
            let keyed = |n: usize| {
                alpha.len() >= n * 2
                    && (0..n)
                        .all(|c| sample(c) == u16::from_be_bytes([alpha[c * 2], alpha[c * 2 + 1]]))
            };
            let px = match hd.color {
                0 => {
                    let g = scale(sample(0));
                    [g, g, g, if keyed(1) { 0 } else { 255 }]
                }
                2 => [
                    scale(sample(0)),
                    scale(sample(1)),
                    scale(sample(2)),
                    if keyed(3) { 0 } else { 255 },
                ],
                3 => {
                    let i = sample(0) as usize;
                    let rgb = palette
                        .get(i * 3..i * 3 + 3)
                        .ok_or("a palette index out of range")?;
                    [rgb[0], rgb[1], rgb[2], alpha.get(i).copied().unwrap_or(255)]
                }
                4 => {
                    let g = scale(sample(0));
                    [g, g, g, scale(sample(1))]
                }
                _ => [
                    scale(sample(0)),
                    scale(sample(1)),
                    scale(sample(2)),
                    scale(sample(3)),
                ],
            };
            img.set(x as i32, y as i32, px);
        }
    }
    Ok(img)
}

/// Undoes the per-row filters: `stride` bytes a row, `bpp` bytes a pixel.
fn unfilter(raw: &[u8], stride: usize, bpp: usize, h: usize) -> Result<Vec<u8>> {
    if raw.len() < (stride + 1) * h {
        return Err("the PNG's pixels end early");
    }
    let mut out = vec![0u8; stride * h];
    for y in 0..h {
        let kind = raw[y * (stride + 1)];
        let src = &raw[y * (stride + 1) + 1..(y + 1) * (stride + 1)];
        for i in 0..stride {
            let a = if i >= bpp {
                out[y * stride + i - bpp]
            } else {
                0
            };
            let b = if y > 0 { out[(y - 1) * stride + i] } else { 0 };
            let c = if y > 0 && i >= bpp {
                out[(y - 1) * stride + i - bpp]
            } else {
                0
            };
            let predicted = match kind {
                0 => 0,
                1 => a,
                2 => b,
                3 => ((a as u16 + b as u16) / 2) as u8,
                4 => paeth(a, b, c),
                _ => return Err("a bad PNG filter"),
            };
            out[y * stride + i] = src[i].wrapping_add(predicted);
        }
    }
    Ok(out)
}

fn paeth(a: u8, b: u8, c: u8) -> u8 {
    let p = a as i16 + b as i16 - c as i16;
    let (pa, pb, pc) = (
        (p - a as i16).abs(),
        (p - b as i16).abs(),
        (p - c as i16).abs(),
    );
    if pa <= pb && pa <= pc {
        a
    } else if pb <= pc {
        b
    } else {
        c
    }
}

fn crc32(parts: &[&[u8]]) -> u32 {
    let mut crc = !0u32;
    for part in parts {
        for &byte in *part {
            crc ^= byte as u32;
            for _ in 0..8 {
                crc = if crc & 1 != 0 {
                    0xedb8_8320 ^ (crc >> 1)
                } else {
                    crc >> 1
                };
            }
        }
    }
    !crc
}

fn chunk(out: &mut Vec<u8>, kind: &[u8; 4], body: &[u8]) {
    out.extend_from_slice(&(body.len() as u32).to_be_bytes());
    out.extend_from_slice(kind);
    out.extend_from_slice(body);
    out.extend_from_slice(&crc32(&[kind, body]).to_be_bytes());
}

/// The image as an RGBA PNG: rows unfiltered, DEFLATE blocks stored.
pub(crate) fn encode(img: &Image) -> Vec<u8> {
    let stride = img.w as usize * 4;
    let mut raw = Vec::with_capacity((stride + 1) * img.h as usize);
    for row in img.px.chunks(stride) {
        raw.push(0);
        raw.extend_from_slice(row);
    }
    let mut z = vec![0x78, 0x01];
    let blocks: Vec<&[u8]> = raw.chunks(65_535).collect();
    for (i, block) in blocks.iter().enumerate() {
        z.push(u8::from(i + 1 == blocks.len()));
        let len = block.len() as u16;
        z.extend_from_slice(&len.to_le_bytes());
        z.extend_from_slice(&(!len).to_le_bytes());
        z.extend_from_slice(block);
    }
    let (mut a, mut b) = (1u32, 0u32);
    for &byte in &raw {
        a = (a + byte as u32) % 65_521;
        b = (b + a) % 65_521;
    }
    z.extend_from_slice(&((b << 16) | a).to_be_bytes());
    let mut ihdr = Vec::with_capacity(13);
    ihdr.extend_from_slice(&img.w.to_be_bytes());
    ihdr.extend_from_slice(&img.h.to_be_bytes());
    ihdr.extend_from_slice(&[8, 6, 0, 0, 0]);
    let mut out = SIGNATURE.to_vec();
    chunk(&mut out, b"IHDR", &ihdr);
    chunk(&mut out, b"IDAT", &z);
    chunk(&mut out, b"IEND", &[]);
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_compressed_rgb_png_decodes_to_its_pixels() {
        // The committed asset, checked against Pillow's decode.
        let img = decode(include_bytes!("../../../assets/canvas/photo.png")).expect("decodes");
        assert_eq!((img.w, img.h), (128, 64));
        assert_eq!(img.get(0, 0), [46, 16, 62, 255]);
        assert_eq!(img.get(127, 63), [94, 208, 178, 255]);
        assert_eq!(img.get(64, 32), [215, 131, 88, 255]);
        let sum: u64 = img.px.iter().map(|&b| b as u64).sum();
        assert_eq!(sum, 5_504_373);
    }

    #[test]
    fn encode_then_decode_is_lossless() {
        let mut img = Image::sample(70, 50);
        img.set(3, 4, [1, 2, 3, 4]);
        let bytes = encode(&img);
        assert_eq!(&bytes[..8], &SIGNATURE);
        assert_eq!(decode(&bytes).expect("decodes"), img);
    }

    #[test]
    fn a_large_image_spans_several_stored_blocks() {
        let img = Image::sample(200, 120);
        assert!(img.px.len() > 65_535);
        assert_eq!(decode(&encode(&img)).expect("decodes"), img);
    }

    #[test]
    fn the_crc_matches_the_standard_check_value() {
        assert_eq!(crc32(&[b"123456789"]), 0xcbf4_3926);
    }

    #[test]
    fn paeth_picks_the_nearest_neighbor() {
        assert_eq!(paeth(10, 20, 10), 20);
        assert_eq!(paeth(20, 10, 10), 20);
        assert_eq!(paeth(5, 5, 5), 5);
    }

    #[test]
    fn a_gray_png_keys_its_trns_sample_out() {
        let mut bytes = SIGNATURE.to_vec();
        chunk(
            &mut bytes,
            b"IHDR",
            &[0, 0, 0, 2, 0, 0, 0, 1, 8, 0, 0, 0, 0],
        );
        chunk(&mut bytes, b"tRNS", &[0, 5]);
        // A stored zlib block: the row's filter byte, then gray 5 and 9.
        let idat = [
            0x78, 0x01, 0x01, 0x03, 0x00, 0xfc, 0xff, 0, 5, 9, 0, 0, 0, 0,
        ];
        chunk(&mut bytes, b"IDAT", &idat);
        chunk(&mut bytes, b"IEND", &[]);
        let img = decode(&bytes).expect("decodes");
        assert_eq!(img.get(0, 0), [5, 5, 5, 0]);
        assert_eq!(img.get(1, 0), [9, 9, 9, 255]);
    }

    #[test]
    fn what_is_not_a_png_is_an_error() {
        assert!(decode(b"GIF89a").is_err());
        assert!(decode(&SIGNATURE).is_err());
    }
}
