//! The floater on AppKit: the controller (hover, the one-second tick),
//! the panel and its labels, and the bridge component.

use std::{
    cell::{OnceCell, RefCell},
    ffi::{CStr, CString},
    rc::Rc,
    sync::atomic::Ordering,
};

use nsh_core::JsonValue;
use nsh_platform_macos::{
    ComponentContext, Components, NativeComponent,
    objc2::{
        DefinedClass, Encode, Encoding, MainThreadMarker, MainThreadOnly, define_class, msg_send,
        rc::Retained,
        runtime::{AnyClass, AnyObject, NSObject},
        sel,
    },
    objc2_app_kit::NSView,
    objc2_foundation::{NSEdgeInsets, NSPoint, NSRect, NSSize},
};

use super::{
    BRIDGE, SHOWN,
    geometry::{Frame, Screen, cpu_percent, frames},
};

/// A `CGColorRef`, typed so the message's encoding checks out.
#[repr(transparent)]
#[derive(Clone, Copy)]
struct CgColor(*const std::ffi::c_void);

// SAFETY: a pointer to the opaque CGColor struct, as AppKit declares it.
unsafe impl Encode for CgColor {
    const ENCODING: Encoding = Encoding::Pointer(&Encoding::Struct("CGColor", &[]));
}

struct Labels {
    clock: Retained<AnyObject>,
    battery: Retained<AnyObject>,
    cpu: Retained<AnyObject>,
    /// The clock in the folded pill, on a Mac with no notch.
    mini: Retained<AnyObject>,
}

#[derive(Default)]
struct State {
    panel: Option<Retained<AnyObject>>,
    labels: Option<Labels>,
    timer: Option<Retained<AnyObject>>,
    folded: Option<Frame>,
    open: Option<Frame>,
    has_notch: bool,
    is_open: bool,
    cpu_before: Option<(u64, u64)>,
}

define_class!(
    // SAFETY: NSObject has no subclassing requirements; the controller
    // only receives its tracking area's events and its timer.
    #[unsafe(super(NSObject))]
    #[thread_kind = MainThreadOnly]
    #[name = "NshStarterNotch"]
    #[ivars = RefCell<State>]
    struct Controller;

    impl Controller {
        #[unsafe(method(mouseEntered:))]
        fn entered(&self, _event: &AnyObject) {
            self.set_open(true);
        }

        #[unsafe(method(mouseExited:))]
        fn exited(&self, _event: &AnyObject) {
            self.set_open(false);
        }

        #[unsafe(method(tick:))]
        fn tick(&self, _timer: &AnyObject) {
            self.refresh();
        }
    }
);

thread_local! {
    static CONTROLLER: OnceCell<Retained<Controller>> = const { OnceCell::new() };
}

fn controller() -> Retained<Controller> {
    CONTROLLER.with(|cell| {
        cell.get_or_init(|| {
            let mtm = MainThreadMarker::new().expect("the notch floater lives on the main thread");
            let this = Controller::alloc(mtm).set_ivars(RefCell::new(State::default()));
            // SAFETY: NSObject's designated initializer.
            unsafe { msg_send![super(this), init] }
        })
        .clone()
    })
}

fn class(name: &CStr) -> &'static AnyClass {
    AnyClass::get(name).expect("an AppKit class")
}

fn ns_string(text: &str) -> Retained<AnyObject> {
    let text = CString::new(text.replace('\0', "")).unwrap_or_default();
    // SAFETY: NSString's documented factory, with a NUL-terminated
    // UTF-8 buffer that outlives the call.
    unsafe { msg_send![class(c"NSString"), stringWithUTF8String: text.as_ptr()] }
}

fn rect(f: Frame) -> NSRect {
    NSRect::new(NSPoint::new(f.x, f.y), NSSize::new(f.w, f.h))
}

fn frame(r: NSRect) -> Frame {
    Frame {
        x: r.origin.x,
        y: r.origin.y,
        w: r.size.width,
        h: r.size.height,
    }
}

/// The screen with the notch, else the menu bar's, with its geometry.
fn screen() -> Option<Screen> {
    // SAFETY: NSScreen's documented API (`safeAreaInsets` and the
    // auxiliary areas are macOS 12; asked only where answered).
    unsafe {
        let screens: Retained<AnyObject> = msg_send![class(c"NSScreen"), screens];
        let count: usize = msg_send![&*screens, count];
        let mut chosen: Option<(Retained<AnyObject>, f64)> = None;
        for at in 0..count {
            let s: Retained<AnyObject> = msg_send![&*screens, objectAtIndex: at];
            let top = if s.class().responds_to(sel!(safeAreaInsets)) {
                let insets: NSEdgeInsets = msg_send![&*s, safeAreaInsets];
                insets.top
            } else {
                0.0
            };
            if top > 0.0 || chosen.is_none() {
                chosen = Some((s, top));
            }
            if top > 0.0 {
                break;
            }
        }
        let (s, top) = chosen?;
        let full: NSRect = msg_send![&*s, frame];
        let visible: NSRect = msg_send![&*s, visibleFrame];
        let full = frame(full);
        let visible = frame(visible);
        let notch = if top > 0.0 && s.class().responds_to(sel!(auxiliaryTopLeftArea)) {
            let left: NSRect = msg_send![&*s, auxiliaryTopLeftArea];
            let right: NSRect = msg_send![&*s, auxiliaryTopRightArea];
            Some((left.origin.x + left.size.width, right.origin.x))
        } else {
            None
        };
        let menu_bar = if top > 0.0 {
            top
        } else {
            (full.y + full.h) - (visible.y + visible.h)
        };
        Some(Screen {
            frame: full,
            menu_bar,
            notch,
        })
    }
}

/// A label for the dark strip.
///
/// # Safety
/// On the main thread.
unsafe fn label(size: f64, weight: f64, secondary: bool) -> Retained<AnyObject> {
    // SAFETY: the caller's promise; NSTextField, NSFont and NSColor's
    // documented factories.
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

// The CPU's tick counters (`host_statistics`, HOST_CPU_LOAD_INFO).
unsafe extern "C" {
    fn mach_host_self() -> u32;
    fn host_statistics(host: u32, flavor: i32, info: *mut u32, count: *mut u32) -> i32;
}

/// `(busy, total)` ticks since boot over every core.
pub(crate) fn cpu_ticks() -> Option<(u64, u64)> {
    thread_local! {
        static HOST: u32 = unsafe { mach_host_self() };
    }
    let mut ticks = [0_u32; 4];
    let mut count = 4_u32;
    // SAFETY: Mach's documented call; HOST_CPU_LOAD_INFO (3) fills four
    // counters: user, system, idle, nice.
    let status =
        HOST.with(|host| unsafe { host_statistics(*host, 3, ticks.as_mut_ptr(), &mut count) });
    if status != 0 {
        return None;
    }
    let [user, system, idle, nice] = ticks.map(u64::from);
    Some((user + system + nice, user + system + nice + idle))
}

impl Controller {
    fn set_shown(&self, shown: bool) {
        SHOWN.store(shown, Ordering::Relaxed);
        if shown {
            self.show();
        } else {
            self.hide();
        }
    }

    fn show(&self) {
        let Some(screen) = screen() else {
            return;
        };
        let (folded, open) = frames(screen);
        let panel = self.panel();
        {
            let mut state = self.ivars().borrow_mut();
            state.folded = Some(folded);
            state.open = Some(open);
            state.has_notch = screen.notch.is_some();
            state.is_open = false;
        }
        // SAFETY: NSWindow and NSTimer's documented API, on the main
        // thread; the timer retains this controller, which lives for the
        // app.
        unsafe {
            let _: () = msg_send![&*panel, setFrame: rect(folded), display: true];
            let _: () = msg_send![&*panel, orderFrontRegardless];
            if self.ivars().borrow().timer.is_none() {
                let none: Option<&AnyObject> = None;
                let timer: Retained<AnyObject> = msg_send![
                    class(c"NSTimer"),
                    scheduledTimerWithTimeInterval: 1.0_f64,
                    target: self,
                    selector: sel!(tick:),
                    userInfo: none,
                    repeats: true
                ];
                self.ivars().borrow_mut().timer = Some(timer);
            }
        }
        self.refresh();
    }

    fn hide(&self) {
        let (timer, panel) = {
            let mut state = self.ivars().borrow_mut();
            state.is_open = false;
            (state.timer.take(), state.panel.clone())
        };
        // SAFETY: NSTimer's `invalidate` and NSWindow's `orderOut:`; no
        // borrow is held, as ordering out may deliver `mouseExited:`.
        unsafe {
            if let Some(timer) = timer {
                let _: () = msg_send![&*timer, invalidate];
            }
            if let Some(panel) = panel {
                let none: Option<&AnyObject> = None;
                let _: () = msg_send![&*panel, orderOut: none];
            }
        }
    }

    /// The panel, made on first use: borderless and non-activating, over
    /// the menu bar on every Space, dark, tracking the pointer.
    fn panel(&self) -> Retained<AnyObject> {
        if let Some(panel) = &self.ivars().borrow().panel {
            return panel.clone();
        }
        // SAFETY: NSPanel, NSView, CALayer, NSAppearance and
        // NSTrackingArea's documented API, on the main thread.
        let (panel, labels) = unsafe {
            // NSWindowStyleMaskBorderless | NonactivatingPanel; buffered.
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
            // Above NSMainMenuWindowLevel (24), so it sits over the menu bar.
            let _: () = msg_send![&*panel, setLevel: 25_isize];
            // CanJoinAllSpaces | Stationary | IgnoresCycle | FullScreenAuxiliary.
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
            // The notch's own black, so the folded floater disappears into it.
            let black: Retained<AnyObject> = msg_send![class(c"NSColor"), blackColor];
            let cg: CgColor = msg_send![&*black, CGColor];
            let _: () = msg_send![&*layer, setBackgroundColor: cg];
            let _: () = msg_send![&*layer, setCornerRadius: 14.0_f64];
            // kCALayerMinXMinYCorner | kCALayerMaxXMinYCorner: the bottom ones.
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
            // MouseEnteredAndExited | ActiveAlways | InVisibleRect.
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

    fn set_open(&self, open: bool) {
        let (panel, target) = {
            let mut state = self.ivars().borrow_mut();
            let (Some(panel), Some(folded), Some(wide)) =
                (state.panel.clone(), state.folded, state.open)
            else {
                return;
            };
            state.is_open = open;
            (panel, if open { wide } else { folded })
        };
        // SAFETY: NSWindow's animated `setFrame:display:animate:`.
        unsafe {
            let _: () = msg_send![&*panel, setFrame: rect(target), display: true, animate: true];
        }
        self.refresh();
    }

    /// The labels' text and places for the time, battery and CPU now.
    fn refresh(&self) {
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
        let battery = match crate::native::system::read().battery {
            Some(b) if b.charging => format!("Battery {:.0}% · charging", b.level),
            Some(b) => format!("Battery {:.0}%", b.level),
            None => "No battery".to_owned(),
        };
        let cpu = cpu.map_or("CPU –".to_owned(), |c| format!("CPU {c:.0}%"));
        let shown = state.is_open;
        let mini = !shown && !state.has_notch;
        // The strip's content sits under the notch, in its lowest 86 points.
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
            // NSDateFormatterNoStyle (0) for the date, ShortStyle (1) for the time.
            msg_send![
                class(c"NSDateFormatter"),
                localizedStringFromDate: &*date,
                dateStyle: 0_usize,
                timeStyle: 1_usize
            ]
        };
        // SAFETY: NSString's `UTF8String`, copied at once.
        let time = unsafe {
            let p: *const std::ffi::c_char = msg_send![&*time, UTF8String];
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

/// The bridge: an empty view on the page that switched the floater.
struct Bridge {
    view: Retained<NSView>,
}

impl NativeComponent for Bridge {
    fn view(&self) -> Retained<NSView> {
        self.view.clone()
    }

    fn set_prop(&mut self, name: &str, value: Option<&JsonValue>) {
        if name == "shown" {
            let shown = value.and_then(JsonValue::as_bool).unwrap_or_default();
            controller().set_shown(shown);
        }
    }
}

fn make(_context: ComponentContext) -> Box<dyn NativeComponent> {
    // SAFETY: NSView's designated initializer.
    let view: Retained<NSView> = unsafe {
        msg_send![
            msg_send![class(c"NSView"), alloc],
            initWithFrame: NSRect::ZERO
        ]
    };
    Box::new(Bridge { view })
}

/// Registers the bridge.
pub fn register(components: &Components) {
    components.register(BRIDGE, Rc::new(make));
}
