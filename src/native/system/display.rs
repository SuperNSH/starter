//! The main display's brightness on Apple silicon, through the private
//! DisplayServices framework: loaded with `dlopen` at run time (no link
//! dependency), so a Mac without it reports the reason, not a crash. Not
//! App Store safe.

use std::ffi::{CStr, c_char, c_int, c_void};
use std::sync::OnceLock;

const FRAMEWORK: &CStr =
    c"/System/Library/PrivateFrameworks/DisplayServices.framework/DisplayServices";
const RTLD_LAZY: c_int = 1;

pub(super) const NOT_LOADED: &str = "The private DisplayServices framework could not be loaded";
pub(super) const NO_SYMBOL: &str =
    "The private DisplayServices framework lacks its brightness calls";
pub(super) const REFUSED: &str =
    "The main display reports no brightness to DisplayServices (an external display?)";

type Get = unsafe extern "C" fn(u32, *mut f32) -> c_int;
type Set = unsafe extern "C" fn(u32, f32) -> c_int;

/// The two calls, found once.
#[derive(Clone, Copy)]
pub(super) struct Calls {
    get: Get,
    set: Set,
}

unsafe extern "C" {
    fn dlopen(path: *const c_char, mode: c_int) -> *mut c_void;
    fn dlsym(handle: *mut c_void, name: *const c_char) -> *mut c_void;
}

#[link(name = "CoreGraphics", kind = "framework")]
unsafe extern "C" {
    fn CGMainDisplayID() -> u32;
}

/// Finds both calls through `lookup` (dlsym, or a test's stand-in).
pub(super) fn resolve(lookup: impl Fn(&CStr) -> *mut c_void) -> Result<Calls, &'static str> {
    let get = lookup(c"DisplayServicesGetBrightness");
    let set = lookup(c"DisplayServicesSetBrightness");
    if get.is_null() || set.is_null() {
        return Err(NO_SYMBOL);
    }
    // SAFETY: both symbols are C functions with these signatures
    // (`int (CGDirectDisplayID, float *)`, `int (CGDirectDisplayID, float)`).
    Ok(unsafe {
        Calls {
            get: std::mem::transmute::<*mut c_void, Get>(get),
            set: std::mem::transmute::<*mut c_void, Set>(set),
        }
    })
}

fn calls() -> Result<Calls, &'static str> {
    static CALLS: OnceLock<Result<Calls, &'static str>> = OnceLock::new();
    *CALLS.get_or_init(|| {
        // SAFETY: dlopen of a system framework; the handle stays open for
        // the process, so the symbols stay valid.
        let handle = unsafe { dlopen(FRAMEWORK.as_ptr(), RTLD_LAZY) };
        if handle.is_null() {
            return Err(NOT_LOADED);
        }
        // SAFETY: dlsym on the open handle, with a NUL-terminated name.
        resolve(|name| unsafe { dlsym(handle, name.as_ptr()) })
    })
}

impl Calls {
    /// The display's brightness in percent.
    pub(super) fn read(self, display: u32) -> Result<f32, &'static str> {
        let mut level = 0.0_f32;
        // SAFETY: writes one f32 through the pointer.
        let status = unsafe { (self.get)(display, &mut level) };
        (status == 0 && level.is_finite())
            .then(|| (level * 100.0).clamp(0.0, 100.0))
            .ok_or(REFUSED)
    }

    /// Sets the display's brightness to `percent`, clamped.
    pub(super) fn write(self, display: u32, percent: f32) -> Result<(), String> {
        let level = unit(percent)?;
        // SAFETY: a plain call with a display id and a level from 0 to 1.
        let status = unsafe { (self.set)(display, level) };
        if status == 0 {
            Ok(())
        } else {
            Err(REFUSED.to_owned())
        }
    }
}

/// A percentage as DisplayServices' level, 0 to 1; a NaN is refused.
pub(super) fn unit(percent: f32) -> Result<f32, String> {
    if percent.is_finite() {
        Ok(percent.clamp(0.0, 100.0) / 100.0)
    } else {
        Err(format!("{percent} is not a level"))
    }
}

fn main_display() -> u32 {
    // SAFETY: CoreGraphics' CGMainDisplayID takes nothing.
    unsafe { CGMainDisplayID() }
}

/// The main display's brightness in percent, or why not.
pub(super) fn brightness() -> Result<f32, &'static str> {
    calls()?.read(main_display())
}

/// Sets the main display's brightness: only on the user's slider.
pub(super) fn set_brightness(percent: f32) -> Result<(), String> {
    calls()?.write(main_display(), percent)
}

#[cfg(test)]
mod tests {
    use std::sync::atomic::{AtomicU32, Ordering};

    use super::*;

    /// The fake display's level, as f32 bits.
    static LEVEL: AtomicU32 = AtomicU32::new(0);

    unsafe extern "C" fn get(_: u32, out: *mut f32) -> c_int {
        // SAFETY: the caller passes a valid f32 pointer.
        unsafe { *out = f32::from_bits(LEVEL.load(Ordering::Relaxed)) };
        0
    }

    unsafe extern "C" fn set(display: u32, level: f32) -> c_int {
        LEVEL.store(level.to_bits(), Ordering::Relaxed);
        i32::from(display != 7)
    }

    fn fake(name: &CStr) -> *mut c_void {
        match name.to_bytes() {
            b"DisplayServicesGetBrightness" => get as *mut c_void,
            b"DisplayServicesSetBrightness" => set as *mut c_void,
            _ => std::ptr::null_mut(),
        }
    }

    #[test]
    fn a_missing_symbol_is_a_reason_not_a_crash() {
        let only_get = |name: &CStr| {
            if name == c"DisplayServicesGetBrightness" {
                fake(name)
            } else {
                std::ptr::null_mut()
            }
        };
        assert!(matches!(resolve(only_get), Err(NO_SYMBOL)));
        assert!(matches!(resolve(|_| std::ptr::null_mut()), Err(NO_SYMBOL)));
    }

    #[test]
    fn levels_are_clamped_and_refusals_carry_their_reason() {
        assert_eq!(unit(140.0), Ok(1.0));
        assert_eq!(unit(-3.0), Ok(0.0));
        assert!(unit(f32::NAN).is_err());
        let calls = resolve(fake).expect("both symbols");
        calls.write(7, 250.0).unwrap();
        assert_eq!(calls.read(7), Ok(100.0));
        calls.write(7, 42.0).unwrap();
        assert!((calls.read(7).unwrap() - 42.0).abs() < 0.01);
        assert_eq!(calls.write(1, 50.0), Err(REFUSED.to_owned()));
    }
}
