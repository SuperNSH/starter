use nsh_platform_macos::objc2::{
    msg_send,
    rc::Retained,
    runtime::{AnyClass, AnyObject, Bool, ClassBuilder, Sel},
};

pub(super) use super::super::objc::{class, ns_string, string_value};

// why: AppKit numbers its text alignments differently on Intel and on Apple silicon (NSText.h).
pub(super) const ALIGN_RIGHT: isize = if cfg!(target_arch = "aarch64") { 2 } else { 1 };

pub(super) fn rect(x: f64, y: f64, w: f64, h: f64) -> nsh_platform_macos::objc2_foundation::NSRect {
    nsh_platform_macos::objc2_foundation::NSRect::new(
        nsh_platform_macos::objc2_foundation::NSPoint::new(x, y),
        nsh_platform_macos::objc2_foundation::NSSize::new(w, h),
    )
}

pub(super) fn shows_dark(view: &AnyObject) -> bool {
    // SAFETY: NSView's `effectiveAppearance`, NSAppearance's `name` and NSString's documented API.
    unsafe {
        let appearance: Retained<AnyObject> = msg_send![view, effectiveAppearance];
        let name: Retained<AnyObject> = msg_send![&*appearance, name];
        msg_send![&*name, containsString: &*ns_string("Dark")]
    }
}

pub(super) fn symbol(name: &str) -> Option<Retained<AnyObject>> {
    let none: Option<&AnyObject> = None;
    // SAFETY: NSImage's SF Symbols factory (macOS 11).
    unsafe {
        msg_send![
            class(c"NSImage"),
            imageWithSystemSymbolName: &*ns_string(name),
            accessibilityDescription: none
        ]
    }
}

pub(super) unsafe fn label(
    text: &str,
    frame: nsh_platform_macos::objc2_foundation::NSRect,
    size: f64,
    secondary: bool,
) -> Retained<AnyObject> {
    // SAFETY: the caller's promise; NSTextField, NSFont and NSColor's
    // documented factories and setters.
    unsafe {
        let label: Retained<AnyObject> =
            msg_send![class(c"NSTextField"), labelWithString: &*ns_string(text)];
        let _: () = msg_send![&*label, setFrame: frame];
        let weight = if secondary { 0.0_f64 } else { 0.23_f64 };
        let font: Retained<AnyObject> =
            msg_send![class(c"NSFont"), systemFontOfSize: size, weight: weight];
        let _: () = msg_send![&*label, setFont: &*font];
        let color: Retained<AnyObject> = if secondary {
            msg_send![class(c"NSColor"), secondaryLabelColor]
        } else {
            msg_send![class(c"NSColor"), labelColor]
        };
        let _: () = msg_send![&*label, setTextColor: &*color];
        let _: () = msg_send![&*label, setLineBreakMode: 4_usize];
        label
    }
}

pub(super) fn yes_subclass(
    name: &std::ffi::CStr,
    superclass: &std::ffi::CStr,
    selector: Sel,
) -> &'static AnyClass {
    if let Some(made) = AnyClass::get(name) {
        return made;
    }
    extern "C-unwind" fn yes(_this: &AnyObject, _cmd: Sel) -> Bool {
        Bool::YES
    }
    let mut builder =
        ClassBuilder::new(name, class(superclass)).expect("a new class name for the bar");
    // SAFETY: the method's signature is the getter's (`-(BOOL)x`).
    unsafe {
        builder.add_method(selector, yes as extern "C-unwind" fn(_, _) -> _);
    }
    builder.register()
}
