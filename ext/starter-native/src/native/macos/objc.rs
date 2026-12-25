//! The Objective-C helpers the AppKit views share.

use std::ffi::{CStr, CString, c_char};

use nsh_platform_macos::{
    objc2::{
        msg_send,
        rc::Retained,
        runtime::{AnyClass, AnyObject},
    },
    objc2_app_kit::{
        NSFontAttributeName, NSFontFamilyAttribute, NSFontTraitsAttribute, NSFontWeightTrait,
        NSForegroundColorAttributeName,
    },
};

pub(super) const FAMILY: &str = "Onest";
pub(super) const REGULAR: f64 = 0.0;
pub(super) const MEDIUM: f64 = 0.23;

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

fn dictionary(keys: &[*const AnyObject], values: &[*const AnyObject]) -> Retained<AnyObject> {
    assert_eq!(keys.len(), values.len());
    // SAFETY: NSDictionary's documented factory, with as many keys as values.
    unsafe {
        msg_send![
            class(c"NSDictionary"),
            dictionaryWithObjects: values.as_ptr(),
            forKeys: keys.as_ptr(),
            count: keys.len()
        ]
    }
}

pub(super) fn font(family: &str, size: f64, weight: f64) -> Retained<AnyObject> {
    let name = ns_string(family);
    // SAFETY: NSNumber, NSFontDescriptor and NSFont's documented factories;
    // the keys are AppKit's constants.
    unsafe {
        let number: Retained<AnyObject> = msg_send![class(c"NSNumber"), numberWithDouble: weight];
        let traits = dictionary(
            &[NSFontWeightTrait as *const _ as *const AnyObject],
            &[Retained::as_ptr(&number)],
        );
        let attributes = dictionary(
            &[
                NSFontFamilyAttribute as *const _ as *const AnyObject,
                NSFontTraitsAttribute as *const _ as *const AnyObject,
            ],
            &[Retained::as_ptr(&name), Retained::as_ptr(&traits)],
        );
        let descriptor: Retained<AnyObject> = msg_send![
            class(c"NSFontDescriptor"),
            fontDescriptorWithFontAttributes: &*attributes
        ];
        let made: Option<Retained<AnyObject>> =
            msg_send![class(c"NSFont"), fontWithDescriptor: &*descriptor, size: size];
        if let Some(made) = made {
            let found: Option<Retained<AnyObject>> = msg_send![&*made, familyName];
            if let Some(found) = found {
                let same: bool = msg_send![&*found, isEqualToString: &*name];
                if same {
                    return made;
                }
            }
        }
        msg_send![class(c"NSFont"), systemFontOfSize: size, weight: weight]
    }
}

pub(super) fn attributed(text: &str, font: &AnyObject, color: &AnyObject) -> Retained<AnyObject> {
    // SAFETY: NSAttributedString's documented initializer; the keys are
    // AppKit's constants.
    unsafe {
        let attributes = dictionary(
            &[
                NSForegroundColorAttributeName as *const _ as *const AnyObject,
                NSFontAttributeName as *const _ as *const AnyObject,
            ],
            &[color as *const AnyObject, font as *const AnyObject],
        );
        msg_send![
            msg_send![class(c"NSAttributedString"), alloc],
            initWithString: &*ns_string(text),
            attributes: &*attributes
        ]
    }
}

// why: NSButton's contentTintColor skips attributed titles (NSButton.h), so a tint reaches only the box.
pub(super) fn label_title(text: &str, size: f64) -> Retained<AnyObject> {
    // SAFETY: NSColor's documented factory.
    let label: Retained<AnyObject> = unsafe { msg_send![class(c"NSColor"), labelColor] };
    attributed(text, &font(FAMILY, size, MEDIUM), &label)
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
