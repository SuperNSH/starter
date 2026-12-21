//! The tint of the AppKit switch (`NativeSwitch`'s `tint`).

use std::ffi::{CStr, c_void};
use std::sync::OnceLock;

use nsh_platform_macos::objc2::{
    Encode, Encoding, ffi, msg_send,
    runtime::{AnyClass, AnyObject, ClassBuilder, Sel},
    sel,
};

use super::objc::class;

// why: NSSwitch has no public tint; on macOS 27.2 the object in this private drawing state colours the on track.
const DRAWING_STATE: &CStr = c"{?=dQq@b1b1b1b1b1}";

static TINT: u8 = 0;

#[repr(C)]
#[derive(Clone, Copy)]
struct DrawingState {
    head: [u64; 3],
    tint: *const AnyObject,
    flags: u32,
}

// SAFETY: the layout of `-[NSSwitch _currentDrawingState]`'s struct, which
// `tinted_class` compares with the running AppKit's before overriding it.
unsafe impl Encode for DrawingState {
    const ENCODING: Encoding = Encoding::Struct(
        "?",
        &[
            Encoding::Double,
            Encoding::ULongLong,
            Encoding::LongLong,
            Encoding::Object,
            Encoding::BitField(1, None),
            Encoding::BitField(1, None),
            Encoding::BitField(1, None),
            Encoding::BitField(1, None),
            Encoding::BitField(1, None),
        ],
    );
}

fn key() -> *const c_void {
    std::ptr::addr_of!(TINT).cast()
}

unsafe extern "C-unwind" fn current_drawing_state(this: &AnyObject, _cmd: Sel) -> DrawingState {
    // SAFETY: NSSwitch's own `_currentDrawingState`, whose struct
    // `tinted_class` checked; the associated object is an NSColor or nil.
    unsafe {
        let mut state: DrawingState =
            msg_send![super(this, class(c"NSSwitch")), _currentDrawingState];
        let tint = ffi::objc_getAssociatedObject(this, key());
        if !tint.is_null() {
            state.tint = tint;
        }
        state
    }
}

fn tinted_class() -> Option<&'static AnyClass> {
    static CLASS: OnceLock<Option<&'static AnyClass>> = OnceLock::new();
    *CLASS.get_or_init(|| {
        let switch = class(c"NSSwitch");
        let method = switch.instance_method(sel!(_currentDrawingState))?;
        if method.arguments_count() != 2 || *method.return_type() != *DRAWING_STATE {
            return None;
        }
        let mut builder = ClassBuilder::new(c"NshStarterTintedSwitch", switch)?;
        // SAFETY: the function takes and returns what the method does, as
        // checked above.
        unsafe {
            builder.add_method(
                sel!(_currentDrawingState),
                current_drawing_state as unsafe extern "C-unwind" fn(_, _) -> _,
            );
        }
        Some(builder.register())
    })
}

/// The class a switch is made of: one that takes a tint where this AppKit
/// allows it, else `NSSwitch`.
pub(super) fn switch_class() -> &'static AnyClass {
    tinted_class().unwrap_or_else(|| class(c"NSSwitch"))
}

/// Colours `switch`'s on track with `tint`, or the system accent with none.
pub(super) fn set_tint(switch: &AnyObject, tint: Option<&AnyObject>) {
    if tinted_class().is_none() {
        return;
    }
    let tint = tint.map_or(std::ptr::null_mut(), |tint| {
        std::ptr::from_ref(tint).cast_mut()
    });
    // SAFETY: an associated object on the switch, then NSView's
    // `setNeedsLayout:`, whose layout redraws the switch with it.
    unsafe {
        ffi::objc_setAssociatedObject(
            std::ptr::from_ref(switch).cast_mut(),
            key(),
            tint,
            ffi::OBJC_ASSOCIATION_RETAIN_NONATOMIC,
        );
        let _: () = msg_send![switch, setNeedsLayout: true];
    }
}

#[cfg(test)]
mod tests {
    use nsh_platform_macos::objc2::rc::Retained;

    use super::*;
    use crate::native::macos::objc::color;

    fn drawing_tint(switch: &AnyObject) -> *const AnyObject {
        // SAFETY: `_currentDrawingState`, whose struct `tinted_class` checked.
        let state: DrawingState = unsafe { msg_send![switch, _currentDrawingState] };
        state.tint
    }

    #[test]
    fn a_tinted_switch_draws_its_on_track_in_the_tint_and_an_untinted_one_in_the_accent() {
        if tinted_class().is_none() {
            return;
        }
        // SAFETY: NSView's designated initializer on the switch class.
        let switch: Retained<AnyObject> =
            unsafe { msg_send![msg_send![switch_class(), alloc], init] };
        assert!(
            drawing_tint(&switch).is_null(),
            "no tint leaves AppKit's own"
        );
        let red = color([1.0, 0.0, 0.0]);
        set_tint(&switch, Some(&red));
        assert_eq!(drawing_tint(&switch), Retained::as_ptr(&red));
        set_tint(&switch, None);
        assert!(
            drawing_tint(&switch).is_null(),
            "clearing the tint gives the accent back"
        );
    }
}
