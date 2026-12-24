use nsh_platform_macos::objc2_foundation::{NSPoint, NSRect};
use nsh_platform_macos::{
    objc2::{
        DefinedClass, msg_send,
        rc::Retained,
        runtime::{AnyObject, Sel},
        sel,
    },
    objc2_app_kit::NSView,
};

use super::ground::Ground;
use super::views::{ALIGN_RIGHT, class, label, ns_string, rect, symbol, yes_subclass};
use super::{Controller, FOOTER, HEIGHT, TOGGLE_CLICK, TOP, Views, WIDTH};

const MOUSE_MOVED: usize = 0x02;
const ACTIVE_IN_KEY_WINDOW: usize = 0x20;
const IN_VISIBLE_RECT: usize = 0x200;
const TRACK_MOVES: usize = MOUSE_MOVED | ACTIVE_IN_KEY_WINDOW | IN_VISIBLE_RECT;

impl Controller {
    pub(super) fn install(&self) {
        super::register_hot_key();
        // SAFETY: NSStatusBar, NSStatusItem and NSMenu's documented API.
        let status = unsafe {
            let bar: Retained<AnyObject> = msg_send![class(c"NSStatusBar"), systemStatusBar];
            let item: Retained<AnyObject> = msg_send![&*bar, statusItemWithLength: -1.0_f64];
            let button: Option<Retained<AnyObject>> = msg_send![&*item, button];
            if let (Some(button), Some(image)) = (button, symbol("command.square")) {
                let _: () = msg_send![&*image, setTemplate: true];
                let _: () = msg_send![&*button, setImage: &*image];
                let _: () = msg_send![&*button, setToolTip: &*ns_string("nsh-starter")];
            }
            let menu: Retained<AnyObject> = msg_send![
                msg_send![class(c"NSMenu"), alloc],
                initWithTitle: &*ns_string("nsh-starter")
            ];
            let add = |title: &str, action: Sel, key: &str| -> Retained<AnyObject> {
                let entry: Retained<AnyObject> = msg_send![
                    &*menu,
                    addItemWithTitle: &*ns_string(title),
                    action: action,
                    keyEquivalent: &*ns_string(key)
                ];
                let _: () = msg_send![&*entry, setTarget: self];
                entry
            };
            let open = add("Open Command Bar", sel!(openBar:), " ");
            let _: () = msg_send![&*open, setKeyEquivalentModifierMask: 1_usize << 19];
            add("Show nsh-starter", sel!(showMain:), "");
            let separator: Retained<AnyObject> = msg_send![class(c"NSMenuItem"), separatorItem];
            let _: () = msg_send![&*menu, addItem: &*separator];
            let _: Retained<AnyObject> = msg_send![
                &*menu,
                addItemWithTitle: &*ns_string("Quit nsh-starter"),
                action: sel!(terminate:),
                keyEquivalent: &*ns_string("q")
            ];
            let _: () = msg_send![&*item, setMenu: &*menu];
            item
        };
        self.ivars().borrow_mut().status = Some(status);
    }

    pub(super) fn views(&self) -> (Retained<AnyObject>, Retained<AnyObject>) {
        if let Some(views) = &self.ivars().borrow().views {
            return (views.panel.clone(), views.field.clone());
        }
        // SAFETY: NSPanel, NSView, NSImageView, NSTextField, NSBox, NSScrollView,
        // NSTrackingArea and NSColor's documented API.
        let views = unsafe {
            let panel_class = yes_subclass(
                c"NshStarterCommandPanel",
                c"NSPanel",
                sel!(canBecomeKeyWindow),
            );
            let panel: Retained<AnyObject> = msg_send![
                msg_send![panel_class, alloc],
                initWithContentRect: rect(0.0, 0.0, WIDTH, HEIGHT),
                styleMask: 1_usize << 7,
                backing: 2_usize,
                defer: false
            ];
            let clear: Retained<AnyObject> = msg_send![class(c"NSColor"), clearColor];
            let _: () = msg_send![&*panel, setOpaque: false];
            let _: () = msg_send![&*panel, setBackgroundColor: &*clear];
            let _: () = msg_send![&*panel, setHasShadow: true];
            let _: () = msg_send![&*panel, setFloatingPanel: true];
            let _: () = msg_send![&*panel, setHidesOnDeactivate: false];
            let _: () = msg_send![&*panel, setReleasedWhenClosed: false];
            let _: () = msg_send![&*panel, setMovableByWindowBackground: true];
            let _: () = msg_send![&*panel, setLevel: 25_isize];
            let _: () = msg_send![&*panel, setCollectionBehavior: 1_usize | (1_usize << 8)];
            let _: () = msg_send![&*panel, setDelegate: self];

            let frame = rect(0.0, 0.0, WIDTH, HEIGHT);
            let root: Retained<NSView> =
                msg_send![msg_send![class(c"NSView"), alloc], initWithFrame: frame];
            let _: () = msg_send![&*root, setWantsLayer: true];
            let _: () = msg_send![&*panel, setContentView: &*root];
            let _: () = msg_send![&*panel, setHasShadow: false];
            let ground = Ground::new(&root);
            let content: Retained<NSView> =
                msg_send![msg_send![class(c"NSView"), alloc], initWithFrame: frame];
            let _: () = msg_send![&*root, addSubview: &*content];

            if let Some(image) = symbol("magnifyingglass") {
                let icon: Retained<AnyObject> =
                    msg_send![class(c"NSImageView"), imageViewWithImage: &*image];
                let _: () = msg_send![&*icon, setFrame: rect(24.0, HEIGHT - 42.0, 20.0, 20.0)];
                let gray: Retained<AnyObject> = msg_send![class(c"NSColor"), secondaryLabelColor];
                let _: () = msg_send![&*icon, setContentTintColor: &*gray];
                let _: () = msg_send![&*content, addSubview: &*icon];
            }
            let field: Retained<AnyObject> = msg_send![
                msg_send![class(c"NSTextField"), alloc],
                initWithFrame: rect(56.0, HEIGHT - 47.0, WIDTH - 80.0, 30.0)
            ];
            let _: () = msg_send![&*field, setBezeled: false];
            let _: () = msg_send![&*field, setBordered: false];
            let _: () = msg_send![&*field, setDrawsBackground: false];
            let _: () = msg_send![&*field, setFocusRingType: 1_usize];
            let font: Retained<AnyObject> =
                msg_send![class(c"NSFont"), systemFontOfSize: 21.0_f64, weight: 0.0_f64];
            let _: () = msg_send![&*field, setFont: &*font];
            let _: () = msg_send![
                &*field,
                setPlaceholderString: &*ns_string("Search pages and actions…")
            ];
            let _: () = msg_send![&*field, setDelegate: self];
            let _: () = msg_send![&*content, addSubview: &*field];

            for y in [HEIGHT - TOP, FOOTER] {
                let line: Retained<AnyObject> = msg_send![
                    msg_send![class(c"NSBox"), alloc],
                    initWithFrame: rect(0.0, y, WIDTH, 1.0)
                ];
                let _: () = msg_send![&*line, setBoxType: 2_usize];
                let _: () = msg_send![&*content, addSubview: &*line];
            }

            let list_class = yes_subclass(c"NshStarterCommandList", c"NSView", sel!(isFlipped));
            let list_height = HEIGHT - TOP - FOOTER - 2.0;
            let list: Retained<AnyObject> = msg_send![
                msg_send![list_class, alloc],
                initWithFrame: rect(0.0, 0.0, WIDTH, list_height)
            ];
            let scroll: Retained<AnyObject> = msg_send![
                msg_send![class(c"NSScrollView"), alloc],
                initWithFrame: rect(0.0, FOOTER + 1.0, WIDTH, list_height)
            ];
            let _: () = msg_send![&*scroll, setDrawsBackground: false];
            let _: () = msg_send![&*scroll, setHasVerticalScroller: true];
            let _: () = msg_send![&*scroll, setAutohidesScrollers: true];
            let pointer: Retained<AnyObject> = msg_send![
                msg_send![class(c"NSTrackingArea"), alloc],
                initWithRect: rect(0.0, 0.0, 0.0, 0.0),
                options: TRACK_MOVES,
                owner: self,
                userInfo: None::<&AnyObject>
            ];
            let _: () = msg_send![&*list, addTrackingArea: &*pointer];
            let clip: Retained<AnyObject> = msg_send![&*scroll, contentView];
            let _: () = msg_send![&*clip, setDrawsBackground: false];
            let _: () = msg_send![&*scroll, setDocumentView: &*list];
            let _: () = msg_send![&*content, addSubview: &*scroll];

            let keys = label(
                "↵ Open     ↑↓ Move     esc Close",
                rect(24.0, 10.0, 360.0, 16.0),
                12.0,
                true,
            );
            let _: () = msg_send![&*content, addSubview: &*keys];
            let anywhere = label(
                &format!("{} from anywhere", crate::command_bar::HOTKEY_LABEL),
                rect(WIDTH - 224.0, 10.0, 200.0, 16.0),
                12.0,
                true,
            );
            let _: () = msg_send![&*anywhere, setAlignment: ALIGN_RIGHT];
            let _: () = msg_send![&*content, addSubview: &*anywhere];

            Views {
                panel,
                field,
                list,
                ground,
            }
        };
        let handles = (views.panel.clone(), views.field.clone());
        self.ivars().borrow_mut().views = Some(views);
        self.dress();
        handles
    }

    pub(super) fn show(&self) {
        let (panel, field) = self.views();
        // SAFETY: NSScreen and NSWindow's documented API.
        unsafe {
            let screen: Option<Retained<AnyObject>> = msg_send![class(c"NSScreen"), mainScreen];
            if let Some(screen) = screen {
                let frame: NSRect = msg_send![&*screen, visibleFrame];
                let x = frame.origin.x + (frame.size.width - WIDTH) / 2.0;
                let y = frame.origin.y + frame.size.height * 0.78 - HEIGHT;
                let _: () = msg_send![&*panel, setFrameOrigin: NSPoint::new(x, y)];
            }
            let _: () = msg_send![&*field, setStringValue: &*ns_string("")];
        }
        self.refilter();
        let none: Option<&AnyObject> = None;
        // SAFETY: as above.
        unsafe {
            let _: () = msg_send![&*panel, makeKeyAndOrderFront: none];
            let _: bool = msg_send![&*panel, makeFirstResponder: &*field];
        }
    }

    pub(super) fn hide(&self) {
        let panel = self
            .ivars()
            .borrow()
            .views
            .as_ref()
            .map(|v| v.panel.clone());
        if let Some(panel) = panel {
            let none: Option<&AnyObject> = None;
            // SAFETY: NSWindow's `orderOut:`.
            let _: () = unsafe { msg_send![&*panel, orderOut: none] };
        }
        self.ivars().borrow_mut().left = None;
    }

    pub(super) fn toggle(&self) {
        let panel = self
            .ivars()
            .borrow()
            .views
            .as_ref()
            .map(|v| v.panel.clone());
        // SAFETY: NSWindow's `isVisible`.
        let visible = panel.is_some_and(|p| unsafe { msg_send![&*p, isVisible] });
        let left = self.ivars().borrow_mut().left.take();
        // why: a click on the bar's own button takes the focus, which hides the bar, before the press arrives.
        let just_left = left.is_some_and(|at| at.elapsed() < TOGGLE_CLICK);
        if visible {
            self.hide();
        } else if !just_left {
            self.show();
        }
    }
}
