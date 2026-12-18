//! The Objective-C helpers the UIKit views share.

use std::ffi::{CStr, CString, c_char};

use objc2::{
    msg_send,
    rc::Retained,
    runtime::{AnyClass, AnyObject},
};

/// `UIControlEventValueChanged`.
pub(super) const VALUE_CHANGED: usize = 1 << 12;
/// `UIControlEventPrimaryActionTriggered`.
pub(super) const PRIMARY_ACTION: usize = 1 << 13;
/// `UIControlEventEditingChanged`.
pub(super) const EDITING_CHANGED: usize = 1 << 17;
/// `UIControlEventEditingDidEndOnExit`.
pub(super) const EDITING_DID_END_ON_EXIT: usize = 1 << 19;

pub(super) fn class(name: &CStr) -> &'static AnyClass {
    AnyClass::get(name).expect("a UIKit class")
}

pub(super) fn ns_string(text: &str) -> Retained<AnyObject> {
    let text = CString::new(text.replace('\0', "")).unwrap_or_default();
    // SAFETY: NSString's documented factory, with a NUL-terminated string.
    unsafe { msg_send![class(c"NSString"), stringWithUTF8String: text.as_ptr()] }
}

/// An NSString's text.
pub(super) fn rust_string(s: Option<&AnyObject>) -> String {
    let Some(s) = s else {
        return String::new();
    };
    // SAFETY: NSString's `UTF8String`, valid while `s` lives.
    unsafe {
        let p: *const c_char = msg_send![s, UTF8String];
        if p.is_null() {
            String::new()
        } else {
            CStr::from_ptr(p).to_string_lossy().into_owned()
        }
    }
}

/// An opaque sRGB `UIColor`.
pub(super) fn color([r, g, b]: [f64; 3]) -> Retained<AnyObject> {
    // SAFETY: UIColor's documented factory.
    unsafe { msg_send![class(c"UIColor"), colorWithRed: r, green: g, blue: b, alpha: 1.0_f64] }
}

/// A class's singleton, through its `getter` (`[UIDevice currentDevice]`).
pub(in crate::native) fn shared(
    class: &CStr,
    getter: objc2::runtime::Sel,
) -> Option<Retained<AnyObject>> {
    let class = AnyClass::get(class)?;
    // SAFETY: a class's documented singleton getter, taking no arguments.
    unsafe { msg_send![class, performSelector: getter] }
}
