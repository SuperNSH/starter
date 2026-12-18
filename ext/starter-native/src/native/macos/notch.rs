//! The notch floater on macOS: the controller that owns its panel and
//! timer, and the bridge its component mounts.

use std::{
    cell::{OnceCell, RefCell},
    rc::Rc,
};

use nsh_core::JsonValue;
use nsh_platform_macos::{
    ComponentContext, Components, NativeComponent,
    objc2::{
        DefinedClass, MainThreadMarker, MainThreadOnly, define_class, msg_send,
        rc::Retained,
        runtime::{AnyObject, NSObject},
        sel,
    },
    objc2_app_kit::NSView,
    objc2_foundation::{NSEdgeInsets, NSPoint, NSRect, NSSize},
};

use super::objc::class;
use crate::native::NOTCH;
use crate::notch::geometry::{Frame, Screen, frames};
use crate::notch::set_shown;

mod panel;

struct Labels {
    clock: Retained<AnyObject>,
    battery: Retained<AnyObject>,
    cpu: Retained<AnyObject>,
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
    // only reads and writes its own ivars and AppKit views on the main
    // thread.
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

/// The screen with the notch (the first with a top safe area), else the
/// first, with its menu bar's height and the notch's edges where it has
/// one.
fn screen() -> Option<Screen> {
    // SAFETY: NSScreen's documented API (`safeAreaInsets` and the
    // auxiliary areas are sent only where the class responds to them).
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
        let (full, visible) = (frame(full), frame(visible));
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

impl Controller {
    /// Shows or hides the floater, keeping `SHOWN` as the page left it.
    fn set_shown(&self, shown: bool) {
        set_shown(shown);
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
        // thread.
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
        // run loop turn happens in between.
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

    /// Folds or opens the panel over the notch, animated, and redraws it.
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
}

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

pub(super) fn register(components: &Components) {
    components.register(NOTCH, Rc::new(make));
}
