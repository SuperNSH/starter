//! A small zlib/DEFLATE decoder (RFC 1950/1951) for opening PNGs: NSH
//! hands a picked image over as its encoded bytes, and the starter has no
//! image decoding crate of its own. Canonical Huffman decoding as in
//! zlib's `puff`.

type Result<T> = std::result::Result<T, &'static str>;

const LEN_BASE: [u16; 29] = [
    3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131,
    163, 195, 227, 258,
];
const LEN_EXTRA: [u8; 29] = [
    0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0,
];
const DIST_BASE: [u16; 30] = [
    1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537,
    2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577,
];
const DIST_EXTRA: [u8; 30] = [
    0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13,
    13,
];
/// The order code length codes arrive in.
const ORDER: [usize; 19] = [
    16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15,
];

/// A canonical Huffman code: how many codes of each length, and the
/// symbols ordered by code.
struct Huffman {
    counts: [u16; 16],
    symbols: Vec<u16>,
}

impl Huffman {
    fn new(lengths: &[u8]) -> Huffman {
        let mut counts = [0u16; 16];
        for &l in lengths {
            counts[l as usize] += 1;
        }
        let mut offsets = [0u16; 16];
        for len in 1..15 {
            offsets[len + 1] = offsets[len] + counts[len];
        }
        let mut symbols = vec![0u16; lengths.len()];
        for (sym, &l) in lengths.iter().enumerate() {
            if l != 0 {
                symbols[offsets[l as usize] as usize] = sym as u16;
                offsets[l as usize] += 1;
            }
        }
        Huffman { counts, symbols }
    }
}

struct Bits<'a> {
    data: &'a [u8],
    pos: usize,
    buf: u32,
    count: u32,
}

impl Bits<'_> {
    fn bits(&mut self, n: u32) -> Result<u32> {
        while self.count < n {
            let byte = *self.data.get(self.pos).ok_or("the data ends early")?;
            self.pos += 1;
            self.buf |= (byte as u32) << self.count;
            self.count += 8;
        }
        let v = self.buf & ((1u64 << n) - 1) as u32;
        self.buf >>= n;
        self.count -= n;
        Ok(v)
    }

    fn decode(&mut self, h: &Huffman) -> Result<u16> {
        let (mut code, mut first, mut index) = (0i32, 0i32, 0i32);
        for len in 1..16 {
            code |= self.bits(1)? as i32;
            let count = h.counts[len] as i32;
            if code - count < first {
                return Ok(h.symbols[(index + code - first) as usize]);
            }
            index += count;
            first = (first + count) << 1;
            code <<= 1;
        }
        Err("a bad Huffman code")
    }
}

/// The bytes a zlib stream holds (the checksum is not checked).
/// The bytes a zlib stream holds, refused past `max` of them so a small
/// file cannot ask for a huge buffer.
pub(crate) fn zlib(data: &[u8], max: usize) -> Result<Vec<u8>> {
    if data.len() < 2
        || data[0] & 0x0f != 8
        || (u16::from(data[0]) << 8 | u16::from(data[1])) % 31 != 0
    {
        return Err("not a zlib stream");
    }
    if data[1] & 0x20 != 0 {
        return Err("a preset dictionary");
    }
    inflate(&data[2..], max)
}

/// The bytes a raw DEFLATE stream holds.
pub(crate) fn inflate(data: &[u8], max: usize) -> Result<Vec<u8>> {
    let mut s = Bits {
        data,
        pos: 0,
        buf: 0,
        count: 0,
    };
    let mut out = Vec::new();
    loop {
        let last = s.bits(1)? == 1;
        match s.bits(2)? {
            0 => stored(&mut s, &mut out)?,
            1 => {
                let mut lengths = [0u8; 288];
                lengths[..144].fill(8);
                lengths[144..256].fill(9);
                lengths[256..280].fill(7);
                lengths[280..].fill(8);
                codes(
                    &mut s,
                    &mut out,
                    &Huffman::new(&lengths),
                    &Huffman::new(&[5; 30]),
                    max,
                )?;
            }
            2 => {
                let (lit, dist) = dynamic(&mut s)?;
                codes(&mut s, &mut out, &lit, &dist, max)?;
            }
            _ => return Err("a bad block type"),
        }
        if out.len() > max {
            return Err("more data than the image holds");
        }
        if last {
            return Ok(out);
        }
    }
}

fn stored(s: &mut Bits, out: &mut Vec<u8>) -> Result<()> {
    s.buf = 0;
    s.count = 0;
    let at = s.pos;
    let head = s.data.get(at..at + 4).ok_or("the data ends early")?;
    let len = u16::from_le_bytes([head[0], head[1]]);
    if len != !u16::from_le_bytes([head[2], head[3]]) {
        return Err("a stored block's length does not check");
    }
    let body = s
        .data
        .get(at + 4..at + 4 + len as usize)
        .ok_or("the data ends early")?;
    out.extend_from_slice(body);
    s.pos = at + 4 + len as usize;
    Ok(())
}

fn dynamic(s: &mut Bits) -> Result<(Huffman, Huffman)> {
    let nlen = s.bits(5)? as usize + 257;
    let ndist = s.bits(5)? as usize + 1;
    let ncode = s.bits(4)? as usize + 4;
    let mut lengths = [0u8; 320];
    for &i in &ORDER[..ncode] {
        lengths[i] = s.bits(3)? as u8;
    }
    let code = Huffman::new(&lengths[..19]);
    let mut i = 0;
    while i < nlen + ndist {
        let sym = s.decode(&code)?;
        let (value, repeat) = match sym {
            0..=15 => (sym as u8, 1),
            16 => {
                let prev = *lengths[..i].last().ok_or("a repeat with nothing before")?;
                (prev, 3 + s.bits(2)? as usize)
            }
            17 => (0, 3 + s.bits(3)? as usize),
            _ => (0, 11 + s.bits(7)? as usize),
        };
        if i + repeat > nlen + ndist {
            return Err("too many code lengths");
        }
        lengths[i..i + repeat].fill(value);
        i += repeat;
    }
    Ok((
        Huffman::new(&lengths[..nlen]),
        Huffman::new(&lengths[nlen..nlen + ndist]),
    ))
}

fn codes(s: &mut Bits, out: &mut Vec<u8>, lit: &Huffman, dist: &Huffman, max: usize) -> Result<()> {
    loop {
        let sym = s.decode(lit)? as usize;
        match sym {
            0..=255 => out.push(sym as u8),
            256 => return Ok(()),
            _ => {
                let i = sym - 257;
                if i >= 29 {
                    return Err("a bad length code");
                }
                let len = LEN_BASE[i] as usize + s.bits(LEN_EXTRA[i] as u32)? as usize;
                let d = s.decode(dist)? as usize;
                if d >= 30 {
                    return Err("a bad distance code");
                }
                let back = DIST_BASE[d] as usize + s.bits(DIST_EXTRA[d] as u32)? as usize;
                if back > out.len() {
                    return Err("a distance before the start");
                }
                if out.len() + len > max {
                    return Err("more data than the image holds");
                }
                let from = out.len() - back;
                // The copy may overlap what it writes: byte by byte.
                for k in 0..len {
                    out.push(out[from + k]);
                }
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_stored_block_comes_back_as_it_is() {
        // zlib header, one final stored block of 5 bytes, adler32.
        let data = [
            0x78, 0x01, 0x01, 0x05, 0x00, 0xfa, 0xff, b'h', b'e', b'l', b'l', b'o', 0, 0, 0, 0,
        ];
        assert_eq!(zlib(&data, 64).expect("inflates"), b"hello");
    }

    #[test]
    fn a_fixed_huffman_block_with_a_back_reference() {
        // `zlib.compress(b"abcabcabcabc")` from Python.
        let data = [
            0x78, 0x9c, 0x4b, 0x4c, 0x4a, 0x4e, 0x84, 0x21, 0x00, 0x1d, 0xe0, 0x04, 0x99,
        ];
        assert_eq!(zlib(&data, 64).expect("inflates"), b"abcabcabcabc");
    }

    #[test]
    fn broken_streams_are_errors() {
        assert!(zlib(&[0x78], 64).is_err());
        assert!(zlib(&[0x00, 0x00, 0x00], 64).is_err());
        assert!(zlib(&[0x78, 0x9c, 0x4b, 0x4c], 64).is_err());
    }

    #[test]
    fn a_stream_past_the_cap_is_refused() {
        // `zlib.compress(b"abcabcabcabc")`: 12 bytes out, over a cap of 8.
        let data = [
            0x78, 0x9c, 0x4b, 0x4c, 0x4a, 0x4e, 0x84, 0x21, 0x00, 0x1d, 0xe0, 0x04, 0x99,
        ];
        assert!(zlib(&data, 8).is_err());
        assert!(zlib(&data, 12).is_ok());
    }
}
