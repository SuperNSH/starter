//! Entropy on the web. NSH's web build selects getrandom's custom backend,
//! whose hook lives in `nsh-js`, which a Rust-only app does not link; this
//! hook answers it from the browser's Web Crypto.

#![cfg(target_arch = "wasm32")]

use wasm_bindgen::JsCast;

/// getrandom's custom-backend hook (shared by its 0.3 and 0.4 releases).
#[unsafe(no_mangle)]
unsafe extern "Rust" fn __getrandom_v03_custom(
    ptr: *mut u8,
    len: usize,
) -> Result<(), getrandom::Error> {
    // SAFETY: getrandom hands a writable range of exactly `len` bytes.
    let dest = unsafe { std::slice::from_raw_parts_mut(ptr, len) };
    let crypto = js_sys::Reflect::get(&js_sys::global(), &"crypto".into())
        .ok()
        .and_then(|crypto| crypto.dyn_into::<web_sys::Crypto>().ok())
        .ok_or(getrandom::Error::UNSUPPORTED)?;
    // Web Crypto fills at most 65536 bytes a call.
    for chunk in dest.chunks_mut(65_536) {
        crypto
            .get_random_values_with_u8_array(chunk)
            .map_err(|_| getrandom::Error::UNSUPPORTED)?;
    }
    Ok(())
}
