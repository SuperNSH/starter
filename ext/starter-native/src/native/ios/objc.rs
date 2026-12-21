//! The Objective-C helpers the UIKit views share.

use std::ffi::{CStr, CString, c_char};

use objc2::{
    msg_send,
    rc::Retained,
    runtime::{AnyClass, AnyObject},
};
use objc2_ui_kit::{NSFontAttributeName, NSForegroundColorAttributeName};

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

pub(super) const BODY_POINTS: f64 = 17.0;

pub(super) fn label_title(text: &str) -> Retained<AnyObject> {
    // SAFETY: UIColor, UIFont, NSDictionary and NSAttributedString's
    // documented factories and initializer; the keys are UIKit's constants.
    unsafe {
        let label: Retained<AnyObject> = msg_send![class(c"UIColor"), labelColor];
        let font: Retained<AnyObject> = msg_send![class(c"UIFont"), systemFontOfSize: BODY_POINTS];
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

const RENDERING_ALWAYS_ORIGINAL: isize = 1;

pub(super) fn painted_symbol(name: &str, colour: &AnyObject) -> Option<Retained<AnyObject>> {
    // SAFETY: UIImage's documented factory and `imageWithTintColor:renderingMode:`.
    unsafe {
        let image: Option<Retained<AnyObject>> =
            msg_send![class(c"UIImage"), systemImageNamed: &*ns_string(name)];
        let image = image?;
        msg_send![&*image, imageWithTintColor: colour, renderingMode: RENDERING_ALWAYS_ORIGINAL]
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
