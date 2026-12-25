use std::{
    cell::{OnceCell, RefCell},
    collections::HashMap,
    ffi::c_void,
    rc::Rc,
    time::{Duration, Instant},
};

use nsh_core::JsonValue;
use nsh_platform_macos::{
    ComponentContext, Components, NativeComponent,
    objc2::{
        DefinedClass, MainThreadMarker, MainThreadOnly, define_class, msg_send,
        rc::Retained,
        runtime::{AnyObject, Bool, NSObject, Sel},
        sel,
    },
    objc2_app_kit::NSView,
};

use crate::native::COMMAND_BAR;

mod ground;
mod list;
mod main_window;
mod paint;
mod panel;
mod style;
mod views;

use style::{Look, Metrics, Words};

const TOGGLE_CLICK: Duration = Duration::from_millis(400);

#[derive(Clone)]
struct Item {
    id: String,
    title: String,
    group: String,
    icon: String,
    shortcut: String,
    front: bool,
}

#[derive(Clone)]
struct Views {
    panel: Retained<AnyObject>,
    content: Retained<NSView>,
    icon: Retained<AnyObject>,
    field: Retained<AnyObject>,
    rules: [Retained<AnyObject>; 2],
    scroll: Retained<AnyObject>,
    list: Retained<AnyObject>,
    hints: Retained<AnyObject>,
    anywhere: Retained<AnyObject>,
    ground: Rc<ground::Ground>,
}

#[derive(Default)]
struct State {
    items: Vec<Item>,
    shown: Vec<usize>,
    selected: usize,
    rows: Vec<Retained<AnyObject>>,
    views: Option<Views>,
    dress: ground::Dress,
    look: Look,
    metrics: Metrics,
    words: Words,
    icons: HashMap<(String, u64), Retained<AnyObject>>,
    context: Option<ComponentContext>,
    bridge: Option<Retained<NSView>>,
    status: Option<Retained<AnyObject>>,
    menu: Option<[Retained<AnyObject>; 3]>,
    main_patched: bool,
    left: Option<Instant>,
}

define_class!(
    // SAFETY: NSObject has no subclassing requirements; the controller
    // only reads and writes its own ivars and AppKit views on the main
    // thread.
    #[unsafe(super(NSObject))]
    #[thread_kind = MainThreadOnly]
    #[name = "NshStarterCommandBar"]
    #[ivars = RefCell<State>]
    struct Controller;

    impl Controller {
        #[unsafe(method(controlTextDidChange:))]
        fn text_changed(&self, _note: &AnyObject) {
            self.refilter();
        }

        #[unsafe(method(control:textView:doCommandBySelector:))]
        fn command(&self, _control: &AnyObject, _view: &AnyObject, command: Sel) -> Bool {
            if command == sel!(moveDown:) {
                self.step(1);
            } else if command == sel!(moveUp:) {
                self.step(-1);
            } else if command == sel!(insertNewline:) {
                let at = self.ivars().borrow().selected;
                self.run(at);
            } else if command == sel!(cancelOperation:) {
                self.hide();
            } else {
                return Bool::NO;
            }
            Bool::YES
        }

        #[unsafe(method(mouseMoved:))]
        fn moved(&self, event: &AnyObject) {
            self.hover(event);
        }

        #[unsafe(method(windowDidResignKey:))]
        fn resigned(&self, _note: &AnyObject) {
            self.hide();
            self.ivars().borrow_mut().left = Some(Instant::now());
        }

        #[unsafe(method(pick:))]
        fn pick(&self, sender: &AnyObject) {
            // SAFETY: the row buttons' `tag`.
            let tag: isize = unsafe { msg_send![sender, tag] };
            self.run(tag.max(0) as usize);
        }

        #[unsafe(method(openBar:))]
        fn open_bar(&self, _sender: Option<&AnyObject>) {
            self.show();
        }

        #[unsafe(method(showMain:))]
        fn show_main_action(&self, _sender: Option<&AnyObject>) {
            self.show_main();
        }

        #[unsafe(method(hideMain:))]
        fn hide_main(&self, _sender: Option<&AnyObject>) {
            if let Some(window) = self.main_window() {
                let none: Option<&AnyObject> = None;
                // SAFETY: NSWindow's `orderOut:`.
                let _: () = unsafe { msg_send![&*window, orderOut: none] };
            }
        }

        #[unsafe(method(patchMain:))]
        fn patch_main_action(&self, _sender: Option<&AnyObject>) {
            self.patch_main();
        }
    }
);

thread_local! {
    static CONTROLLER: OnceCell<Retained<Controller>> = const { OnceCell::new() };
}

fn controller() -> Retained<Controller> {
    CONTROLLER.with(|cell| {
        cell.get_or_init(|| {
            let mtm = MainThreadMarker::new().expect("the command bar lives on the main thread");
            let this = Controller::alloc(mtm).set_ivars(RefCell::new(State::default()));
            // SAFETY: NSObject's designated initializer.
            let this: Retained<Controller> = unsafe { msg_send![super(this), init] };
            this.install();
            this
        })
        .clone()
    })
}

#[repr(C)]
struct EventTypeSpec {
    event_class: u32,
    event_kind: u32,
}

#[repr(C)]
struct EventHotKeyId {
    signature: u32,
    id: u32,
}

#[link(name = "Carbon", kind = "framework")]
unsafe extern "C" {
    fn GetApplicationEventTarget() -> *mut c_void;
    fn InstallEventHandler(
        target: *mut c_void,
        handler: extern "C" fn(*mut c_void, *mut c_void, *mut c_void) -> i32,
        count: u32,
        types: *const EventTypeSpec,
        user_data: *mut c_void,
        out: *mut *mut c_void,
    ) -> i32;
    fn RegisterEventHotKey(
        key_code: u32,
        modifiers: u32,
        id: EventHotKeyId,
        target: *mut c_void,
        options: u32,
        out: *mut *mut c_void,
    ) -> i32;
}

extern "C" fn hot_key(_next: *mut c_void, _event: *mut c_void, _data: *mut c_void) -> i32 {
    controller().toggle();
    0
}

fn register_hot_key() {
    let pressed = EventTypeSpec {
        event_class: u32::from_be_bytes(*b"keyb"),
        event_kind: 5,
    };
    let id = EventHotKeyId {
        signature: u32::from_be_bytes(*b"nshs"),
        id: 1,
    };
    let mut handler = std::ptr::null_mut();
    let mut key = std::ptr::null_mut();
    // SAFETY: Carbon's documented calls, on the main thread, with the
    // out pointers live for the calls.
    unsafe {
        let target = GetApplicationEventTarget();
        let installed = InstallEventHandler(
            target,
            hot_key,
            1,
            &pressed,
            std::ptr::null_mut(),
            &mut handler,
        );
        let registered = RegisterEventHotKey(49, 0x0800, id, target, 0, &mut key);
        if installed != 0 || registered != 0 {
            log::warn!(
                "command bar: the {} shortcut is unavailable (install {installed}, register {registered})",
                crate::command_bar::HOTKEY_LABEL
            );
        }
    }
}

struct Bridge {
    view: Retained<NSView>,
    opened: u64,
}

impl NativeComponent for Bridge {
    fn view(&self) -> Retained<NSView> {
        self.view.clone()
    }

    fn set_prop(&mut self, name: &str, value: Option<&JsonValue>) {
        let bar = controller();
        match name {
            "items" => {
                let items = value
                    .and_then(JsonValue::as_array)
                    .map(|list| {
                        list.iter()
                            .map(|c| {
                                let text = |k: &str| c[k].as_str().unwrap_or_default().to_owned();
                                Item {
                                    id: text("id"),
                                    title: text("title"),
                                    group: text("group"),
                                    icon: text("icon"),
                                    shortcut: text("shortcut"),
                                    front: c["front"].as_bool().unwrap_or_default(),
                                }
                            })
                            .collect()
                    })
                    .unwrap_or_default();
                bar.ivars().borrow_mut().items = items;
            }
            "look" => {
                if let Some(value) = value {
                    bar.ivars().borrow_mut().look = Look::read(value);
                    bar.paint();
                }
            }
            "metrics" => {
                if let Some(value) = value {
                    bar.ivars().borrow_mut().metrics = Metrics::read(value);
                    bar.paint();
                }
            }
            "words" => {
                if let Some(value) = value {
                    bar.ivars().borrow_mut().words = Words::read(value);
                    bar.paint();
                }
            }
            "open" => {
                let seen = value.and_then(JsonValue::as_u64).unwrap_or_default();
                if seen > self.opened {
                    self.opened = seen;
                    bar.toggle();
                }
            }
            "ground" | "fill" | "fillAlpha" => {
                bar.ivars().borrow_mut().dress.set(name, value);
                bar.dress();
            }
            _ => {}
        }
    }
}

fn make(context: ComponentContext) -> Box<dyn NativeComponent> {
    let bar = controller();
    // SAFETY: NSView's designated initializer.
    let view: Retained<NSView> = unsafe {
        msg_send![
            msg_send![views::class(c"NSView"), alloc],
            initWithFrame: views::rect(0.0, 0.0, 0.0, 0.0)
        ]
    };
    {
        let mut state = bar.ivars().borrow_mut();
        state.context = Some(context);
        state.bridge = Some(view.clone());
    }
    bar.patch_main();
    Box::new(Bridge { view, opened: 0 })
}

pub(super) fn register(components: &Components) {
    components.register(COMMAND_BAR, Rc::new(make));
}
