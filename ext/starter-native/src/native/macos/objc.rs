//! The Objective-C helpers the AppKit views share.

use std::ffi::{CStr, CString, c_char};

use nsh_platform_macos::{
    objc2::{
        msg_send,
        rc::Retained,
        runtime::{AnyClass, AnyObject},
    },
    objc2_app_kit::{NSFontAttributeName, NSForegroundColorAttributeName},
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

// why: NSButton's contentTintColor skips attributed titles (NSButton.h), so a tint reaches only the box.
pub(super) fn label_title(text: &str, size: f64) -> Retained<AnyObject> {
    // SAFETY: NSColor, NSFont, NSDictionary and NSAttributedString's
    // documented factories and initializer; the keys are AppKit's constants.
    unsafe {
        let label: Retained<AnyObject> = msg_send![class(c"NSColor"), labelColor];
        let font: Retained<AnyObject> = msg_send![class(c"NSFont"), systemFontOfSize: size];
        let keys: [*const AnyObject; 2] = [
            (NSForegroundColorAttributeName as *const _ as *const AnyObject),
            (NSFontAttributeName as *const _ as *const AnyObject),
        ];
        let values: [*const AnyObject; 2] = [Retained::as_ptr(&label), Retained::as_ptr(&font)];
        let attributes: Retained<AnyObject> = msg_send![
            class(c"NSDictionary"),
            dictionaryWithObjects: values.as_ptr(),
            forKeys: keys.as_ptr(),
            count: 2_usize
        ];
        msg_send![
            msg_send![class(c"NSAttributedString"), alloc],
            initWithString: &*ns_string(text),
            attributes: &*attributes
        ]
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

/// The user's locale with its hours counted as `cycle` (`"h12"` or `"h23"`).
pub(super) fn hour_locale(cycle: &str) -> Retained<AnyObject> {
    // SAFETY: NSLocale's documented `currentLocale`, `localeIdentifier` and
    // `localeWithLocaleIdentifier:`; NSString's `UTF8String`, valid while the
    // identifier lives.
    unsafe {
        let current: Retained<AnyObject> = msg_send![class(c"NSLocale"), currentLocale];
        let id: Retained<AnyObject> = msg_send![&*current, localeIdentifier];
        let p: *const c_char = msg_send![&*id, UTF8String];
        let current = if p.is_null() {
            String::new()
        } else {
            CStr::from_ptr(p).to_string_lossy().into_owned()
        };
        let next = ns_string(&crate::native::props::with_hour_cycle(&current, cycle));
        msg_send![class(c"NSLocale"), localeWithLocaleIdentifier: &*next]
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_label_title_is_in_the_label_colour_at_the_size_asked_so_a_tint_never_reaches_it() {
        let title = label_title("Show hidden files", 15.0);
        // SAFETY: NSAttributedString, NSColor and NSFont's documented getters
        // on the string `label_title` made.
        unsafe {
            let length: usize = msg_send![&*title, length];
            assert_eq!(length, "Show hidden files".len());
            let none: *mut nsh_platform_macos::objc2_foundation::NSRange = std::ptr::null_mut();
            let colour: Retained<AnyObject> = msg_send![
                &*title,
                attribute: NSForegroundColorAttributeName,
                atIndex: 0_usize,
                effectiveRange: none
            ];
            let label: Retained<AnyObject> = msg_send![class(c"NSColor"), labelColor];
            let same: bool = msg_send![&*colour, isEqual: &*label];
            assert!(same, "the title takes the label colour");
            let font: Retained<AnyObject> = msg_send![
                &*title,
                attribute: NSFontAttributeName,
                atIndex: 0_usize,
                effectiveRange: none
            ];
            let size: f64 = msg_send![&*font, pointSize];
            assert_eq!(size, 15.0);
        }
    }
}
