//! The notch floater's panel: the black rounded panel with its labels, and
//! the once-a-second refresh of their text.

use std::ffi::{CStr, c_char};

use nsh_platform_macos::objc2_foundation::NSRect;
use nsh_platform_macos::{
    objc2::{DefinedClass, Encode, Encoding, msg_send, rc::Retained, runtime::AnyObject},
    objc2_app_kit::NSView,
};

use super::super::objc::{class, ns_string};
use super::{Controller, Frame, Labels, rect};
use crate::native::macos::cpu::cpu_ticks;
use crate::native::sys;
use crate::notch::geometry::cpu_percent;

/// An opaque `CGColorRef`, as `CALayer.setBackgroundColor:` takes it.
#[repr(transparent)]
#[derive(Clone, Copy)]
struct CgColor(*const std::ffi::c_void);

// SAFETY: a pointer to the opaque CGColor struct, as AppKit declares it.
unsafe impl Encode for CgColor {
    const ENCODING: Encoding = Encoding::Pointer(&Encoding::Struct("CGColor", &[]));
}

/// A hidden monospaced-digit label in the panel's colours.
unsafe fn label(size: f64, weight: f64, secondary: bool) -> Retained<AnyObject> {
    // SAFETY: the caller's promise; NSTextField, NSFont and NSColor's
    // documented factories and setters.
    unsafe {
        let label: Retained<AnyObject> =
            msg_send![class(c"NSTextField"), labelWithString: &*ns_string("")];
        let font: Retained<AnyObject> = msg_send![
            class(c"NSFont"),
            monospacedDigitSystemFontOfSize: size,
            weight: weight
        ];
        let _: () = msg_send![&*label, setFont: &*font];
        let color: Retained<AnyObject> = if secondary {
            msg_send![class(c"NSColor"), secondaryLabelColor]
        } else {
            msg_send![class(c"NSColor"), labelColor]
        };
        let _: () = msg_send![&*label, setTextColor: &*color];
        let _: () = msg_send![&*label, setHidden: true];
        label
    }
}

impl Controller {
    /// The panel and its four labels, made on first use.
    pub(super) fn panel(&self) -> Retained<AnyObject> {
        if let Some(panel) = &self.ivars().borrow().panel {
            return panel.clone();
        }
        // SAFETY: NSPanel, NSView, CALayer, NSAppearance and
        // NSTrackingArea's documented API.
        let (panel, labels) = unsafe {
            let panel: Retained<AnyObject> = msg_send![
                msg_send![class(c"NSPanel"), alloc],
                initWithContentRect: rect(Frame { x: 0.0, y: 0.0, w: 200.0, h: 32.0 }),
                styleMask: 1_usize << 7,
                backing: 2_usize,
                defer: false
            ];
            let clear: Retained<AnyObject> = msg_send![class(c"NSColor"), clearColor];
            let _: () = msg_send![&*panel, setOpaque: false];
            let _: () = msg_send![&*panel, setBackgroundColor: &*clear];
            let _: () = msg_send![&*panel, setHasShadow: false];
            let _: () = msg_send![&*panel, setHidesOnDeactivate: false];
            let _: () = msg_send![&*panel, setReleasedWhenClosed: false];
            let _: () = msg_send![&*panel, setLevel: 25_isize];
            let _: () = msg_send![
                &*panel,
                setCollectionBehavior: 1_usize | (1 << 4) | (1 << 6) | (1 << 8)
            ];
            let dark: Option<Retained<AnyObject>> = msg_send![
                class(c"NSAppearance"),
                appearanceNamed: &*ns_string("NSAppearanceNameDarkAqua")
            ];
            if let Some(dark) = dark {
                let _: () = msg_send![&*panel, setAppearance: &*dark];
            }
            let root: Retained<NSView> = msg_send![
                msg_send![class(c"NSView"), alloc],
                initWithFrame: rect(Frame { x: 0.0, y: 0.0, w: 200.0, h: 32.0 })
            ];
            let _: () = msg_send![&*root, setWantsLayer: true];
            let layer: Retained<AnyObject> = msg_send![&*root, layer];
            let black: Retained<AnyObject> = msg_send![class(c"NSColor"), blackColor];
            let cg: CgColor = msg_send![&*black, CGColor];
            let _: () = msg_send![&*layer, setBackgroundColor: cg];
            let _: () = msg_send![&*layer, setCornerRadius: 14.0_f64];
            let _: () = msg_send![&*layer, setMaskedCorners: 3_usize];
            let _: () = msg_send![&*panel, setContentView: &*root];
            let labels = Labels {
                clock: label(28.0, 0.3, false),
                battery: label(13.0, 0.0, true),
                cpu: label(13.0, 0.0, true),
                mini: label(13.0, 0.23, false),
            };
            for l in [&labels.clock, &labels.battery, &labels.cpu, &labels.mini] {
                let _: () = msg_send![&*root, addSubview: &**l];
            }
            let none: Option<&AnyObject> = None;
            let area: Retained<AnyObject> = msg_send![
                msg_send![class(c"NSTrackingArea"), alloc],
                initWithRect: NSRect::ZERO,
                options: 0x01_usize | 0x80 | 0x200,
                owner: self,
                userInfo: none
            ];
            let _: () = msg_send![&*root, addTrackingArea: &*area];
            (panel, labels)
        };
        let mut state = self.ivars().borrow_mut();
        state.panel = Some(panel.clone());
        state.labels = Some(labels);
        panel
    }

    /// Once a second: the time, the battery and the CPU load since the
    /// last tick, placed for the folded or the open frame.
    pub(super) fn refresh(&self) {
        let now = cpu_ticks();
        let mut state = self.ivars().borrow_mut();
        let cpu = state
            .cpu_before
            .zip(now)
            .and_then(|(before, now)| cpu_percent(before, now));
        if now.is_some() {
            state.cpu_before = now;
        }
        let (Some(labels), Some(open), Some(folded)) = (&state.labels, state.open, state.folded)
        else {
            return;
        };
        let battery = match sys::read().battery {
            Some(b) if b.charging => format!("Battery {:.0}% · charging", b.level),
            Some(b) => format!("Battery {:.0}%", b.level),
            None => "No battery".to_owned(),
        };
        let cpu = cpu.map_or("CPU –".to_owned(), |c| format!("CPU {c:.0}%"));
        let shown = state.is_open;
        let mini = !shown && !state.has_notch;
        let w = open.w;
        let place = |l: &AnyObject, text: &str, f: Frame, visible: bool| {
            // SAFETY: NSTextField's setters, on the main thread.
            unsafe {
                let _: () = msg_send![l, setStringValue: &*ns_string(text)];
                let _: () = msg_send![l, setFrame: rect(f)];
                let _: () = msg_send![l, setHidden: !visible];
            }
        };
        // SAFETY: NSDate and NSDateFormatter's documented factories.
        let time: Retained<AnyObject> = unsafe {
            let date: Retained<AnyObject> = msg_send![class(c"NSDate"), date];
            msg_send![
                class(c"NSDateFormatter"),
                localizedStringFromDate: &*date,
                dateStyle: 0_usize,
                timeStyle: 1_usize
            ]
        };
        // SAFETY: NSString's `UTF8String`, copied at once.
        let time = unsafe {
            let p: *const c_char = msg_send![&*time, UTF8String];
            CStr::from_ptr(p).to_string_lossy().into_owned()
        };
        let col = |x: f64, y: f64, w: f64, h: f64| Frame { x, y, w, h };
        place(&labels.clock, &time, col(22.0, 18.0, 180.0, 40.0), shown);
        place(
            &labels.battery,
            &battery,
            col(w - 210.0, 44.0, 190.0, 20.0),
            shown,
        );
        place(&labels.cpu, &cpu, col(w - 210.0, 20.0, 190.0, 20.0), shown);
        place(
            &labels.mini,
            &time,
            col(16.0, 5.0, folded.w - 32.0, 18.0),
            mini,
        );
    }
}
