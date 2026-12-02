
use std::{
    cell::{OnceCell, RefCell},
    ffi::CString,
    rc::Rc,
    sync::atomic::Ordering,
};

use nsh_core::JsonValue;
use nsh_platform_macos::{
    ComponentContext, Components, NativeComponent,
    objc2::{
        DefinedClass, MainThreadMarker, MainThreadOnly, define_class, msg_send,
        rc::Retained,
        runtime::{AnyClass, AnyObject, NSObject},
        sel,
    },
    objc2_app_kit::NSView,
    objc2_foundation::NSRect,
};

use super::{BRIDGE, SAMPLES, SHOWN, title};
use crate::native::notch::{cpu_percent, cpu_ticks};

#[derive(Default)]
struct State {
    item: Option<Retained<AnyObject>>,
    timer: Option<Retained<AnyObject>>,
    before: Option<(u64, u64)>,
    samples: Vec<f32>,
}

define_class!(
    #[unsafe(super(NSObject))]
    #[thread_kind = MainThreadOnly]
    #[name = "NshStarterMenubarChart"]
    #[ivars = RefCell<State>]
    struct Controller;

    impl Controller {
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
            let mtm = MainThreadMarker::new().expect("the menu bar chart lives on the main thread");
            let this = Controller::alloc(mtm).set_ivars(RefCell::new(State::default()));
            unsafe { msg_send![super(this), init] }
        })
        .clone()
    })
}

fn class(name: &std::ffi::CStr) -> &'static AnyClass {
    AnyClass::get(name).expect("an AppKit class")
}

fn ns_string(text: &str) -> Retained<AnyObject> {
    let text = CString::new(text.replace('\0', "")).unwrap_or_default();
    unsafe { msg_send![class(c"NSString"), stringWithUTF8String: text.as_ptr()] }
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
        if self.ivars().borrow().item.is_some() {
            return;
        }
        let (item, timer) = unsafe {
            let bar: Retained<AnyObject> = msg_send![class(c"NSStatusBar"), systemStatusBar];
            let item: Retained<AnyObject> = msg_send![&*bar, statusItemWithLength: -1.0_f64];
            let none: Option<&AnyObject> = None;
            let timer: Retained<AnyObject> = msg_send![
                class(c"NSTimer"),
                scheduledTimerWithTimeInterval: 1.0_f64,
                target: self,
                selector: sel!(tick:),
                userInfo: none,
                repeats: true
            ];
            (item, timer)
        };
        {
            let mut state = self.ivars().borrow_mut();
            state.item = Some(item);
            state.timer = Some(timer);
            state.before = cpu_ticks();
            state.samples.clear();
        }
        self.refresh();
    }

    fn hide(&self) {
        let (item, timer) = {
            let mut state = self.ivars().borrow_mut();
            (state.item.take(), state.timer.take())
        };
        unsafe {
            if let Some(timer) = timer {
                let _: () = msg_send![&*timer, invalidate];
            }
            if let Some(item) = item {
                let bar: Retained<AnyObject> = msg_send![class(c"NSStatusBar"), systemStatusBar];
                let _: () = msg_send![&*bar, removeStatusItem: &*item];
            }
        }
    }

    fn refresh(&self) {
        let now = cpu_ticks();
        let text = {
            let mut state = self.ivars().borrow_mut();
            if let Some(percent) = state
                .before
                .zip(now)
                .and_then(|(before, now)| cpu_percent(before, now))
            {
                state.samples.push(percent);
                if state.samples.len() > SAMPLES {
                    state.samples.remove(0);
                }
            }
            if now.is_some() {
                state.before = now;
            }
            title(&state.samples)
        };
        let Some(item) = self.ivars().borrow().item.clone() else {
            return;
        };
        unsafe {
            let button: Option<Retained<AnyObject>> = msg_send![&*item, button];
            if let Some(button) = button {
                let _: () = msg_send![&*button, setTitle: &*ns_string(&text)];
            }
        }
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
    let view: Retained<NSView> = unsafe {
        msg_send![
            msg_send![class(c"NSView"), alloc],
            initWithFrame: NSRect::ZERO
        ]
    };
    Box::new(Bridge { view })
}

pub fn register(components: &Components) {
    components.register(BRIDGE, Rc::new(make));
}
