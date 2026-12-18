//! The Objective-C helpers the AppKit views share.

use std::ffi::{CStr, CString, c_char};

use nsh_platform_macos::objc2::{
    msg_send,
    rc::Retained,
    runtime::{AnyClass, AnyObject},
};

pub(super) fn class(name: &CStr) -> &'static AnyClass {
    AnyClass::get(name).expect("an AppKit class")
}

pub(super) fn ns_string(text: &str) -> Retained<AnyObject> {
    let text = CString::new(text.replace('\0', "")).unwrap_or_default();
    // SAFETY: NSString's documented factory, with a NUL-terminated string.
    unsafe { msg_send![class(c"NSString"), stringWithUTF8String: text.as_ptr()] }
}

/// The `stringValue` of an AppKit control, as text.
pub(super) unsafe fn string_value(control: &AnyObject) -> String {
    // SAFETY: the caller's promise that `control` answers `stringValue`,
    // then NSString's `UTF8String`, valid while the string lives.
    unsafe {
        let s: Option<Retained<AnyObject>> = msg_send![control, stringValue];
        let Some(s) = s else {
            return String::new();
        };
        let p: *const c_char = msg_send![&*s, UTF8String];
        if p.is_null() {
            String::new()
        } else {
            CStr::from_ptr(p).to_string_lossy().into_owned()
        }
    }
}

/// An opaque sRGB `NSColor`.
pub(super) fn color([r, g, b]: [f64; 3]) -> Retained<AnyObject> {
    // SAFETY: NSColor's documented factory.
    unsafe {
        msg_send![
            class(c"NSColor"),
            colorWithSRGBRed: r,
            green: g,
            blue: b,
            alpha: 1.0_f64
        ]
    }
}
