use std::rc::Rc;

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
use super::views::{class, fill_box, label, ns_string, rect, yes_subclass};
use super::{Controller, TOGGLE_CLICK, Views};

const MOUSE_MOVED: usize = 0x02;
const ACTIVE_IN_KEY_WINDOW: usize = 0x20;
const IN_VISIBLE_RECT: usize = 0x200;
const TRACK_MOVES: usize = MOUSE_MOVED | ACTIVE_IN_KEY_WINDOW | IN_VISIBLE_RECT;

impl Controller {
    pub(super) fn install(&self) {
        super::register_hot_key();
        // SAFETY: NSStatusBar, NSStatusItem and NSMenu's documented API.
        let (status, menu) = unsafe {
            let bar: Retained<AnyObject> = msg_send![class(c"NSStatusBar"), systemStatusBar];
            let item: Retained<AnyObject> = msg_send![&*bar, statusItemWithLength: -1.0_f64];
            let menu: Retained<AnyObject> = msg_send![msg_send![class(c"NSMenu"), alloc], init];
            let add = |action: Sel, key: &str| -> Retained<AnyObject> {
                let entry: Retained<AnyObject> = msg_send![
                    &*menu,
                    addItemWithTitle: &*ns_string(""),
                    action: action,
                    keyEquivalent: &*ns_string(key)
                ];
                entry
            };
            let open = add(sel!(openBar:), " ");
            let _: () = msg_send![&*open, setTarget: self];
            let _: () = msg_send![&*open, setKeyEquivalentModifierMask: 1_usize << 19];
            let show = add(sel!(showMain:), "");
            let _: () = msg_send![&*show, setTarget: self];
            let separator: Retained<AnyObject> = msg_send![class(c"NSMenuItem"), separatorItem];
            let _: () = msg_send![&*menu, addItem: &*separator];
            let quit = add(sel!(terminate:), "q");
            let _: () = msg_send![&*item, setMenu: &*menu];
            (item, [open, show, quit])
        };
        let mut state = self.ivars().borrow_mut();
        state.status = Some(status);
        state.menu = Some(menu);
    }

    pub(super) fn views(&self) -> (Retained<AnyObject>, Retained<AnyObject>) {
        if let Some(views) = &self.ivars().borrow().views {
            return (views.panel.clone(), views.field.clone());
        }
        let empty = rect(0.0, 0.0, 0.0, 0.0);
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
                initWithContentRect: empty,
                styleMask: 1_usize << 7,
                backing: 2_usize,
                defer: false
            ];
            let clear: Retained<AnyObject> = msg_send![class(c"NSColor"), clearColor];
            let _: () = msg_send![&*panel, setOpaque: false];
            let _: () = msg_send![&*panel, setBackgroundColor: &*clear];
            let _: () = msg_send![&*panel, setFloatingPanel: true];
            let _: () = msg_send![&*panel, setHidesOnDeactivate: false];
            let _: () = msg_send![&*panel, setReleasedWhenClosed: false];
            let _: () = msg_send![&*panel, setMovableByWindowBackground: true];
            let _: () = msg_send![&*panel, setLevel: 25_isize];
            let _: () = msg_send![&*panel, setCollectionBehavior: 1_usize | (1_usize << 8)];
            let _: () = msg_send![&*panel, setDelegate: self];

            let root: Retained<NSView> =
                msg_send![msg_send![class(c"NSView"), alloc], initWithFrame: empty];
            let _: () = msg_send![&*root, setWantsLayer: true];
            let _: () = msg_send![&*panel, setContentView: &*root];
            let _: () = msg_send![&*panel, setHasShadow: false];
            let ground = Ground::new(&root);
            let content: Retained<NSView> =
                msg_send![msg_send![class(c"NSView"), alloc], initWithFrame: empty];
            let _: () = msg_send![&*root, addSubview: &*content];

            let icon: Retained<AnyObject> =
                msg_send![msg_send![class(c"NSImageView"), alloc], initWithFrame: empty];
            let _: () = msg_send![&*content, addSubview: &*icon];
            let field: Retained<AnyObject> =
                msg_send![msg_send![class(c"NSTextField"), alloc], initWithFrame: empty];
            let _: () = msg_send![&*field, setBezeled: false];
            let _: () = msg_send![&*field, setBordered: false];
            let _: () = msg_send![&*field, setDrawsBackground: false];
            let _: () = msg_send![&*field, setFocusRingType: 1_usize];
            let _: () = msg_send![&*field, setDelegate: self];
            let _: () = msg_send![&*content, addSubview: &*field];

            let rules = [fill_box(empty, 0.0, ""), fill_box(empty, 0.0, "")];
            for rule in &rules {
                let _: () = msg_send![&*content, addSubview: &**rule];
            }

            let list_class = yes_subclass(c"NshStarterCommandList", c"NSView", sel!(isFlipped));
            let list: Retained<AnyObject> =
                msg_send![msg_send![list_class, alloc], initWithFrame: empty];
            let scroll: Retained<AnyObject> =
                msg_send![msg_send![class(c"NSScrollView"), alloc], initWithFrame: empty];
            let _: () = msg_send![&*scroll, setDrawsBackground: false];
            let _: () = msg_send![&*scroll, setHasVerticalScroller: true];
            let _: () = msg_send![&*scroll, setAutohidesScrollers: true];
            let pointer: Retained<AnyObject> = msg_send![
                msg_send![class(c"NSTrackingArea"), alloc],
                initWithRect: empty,
                options: TRACK_MOVES,
                owner: self,
                userInfo: None::<&AnyObject>
            ];
            let _: () = msg_send![&*list, addTrackingArea: &*pointer];
            let clip: Retained<AnyObject> = msg_send![&*scroll, contentView];
            let _: () = msg_send![&*clip, setDrawsBackground: false];
            let _: () = msg_send![&*scroll, setDocumentView: &*list];
            let _: () = msg_send![&*content, addSubview: &*scroll];

            let hints: Retained<AnyObject> =
                msg_send![msg_send![class(c"NSView"), alloc], initWithFrame: empty];
            let _: () = msg_send![&*content, addSubview: &*hints];
            let anywhere = label();
            let _: () = msg_send![&*content, addSubview: &*anywhere];

            Views {
                panel,
                content,
                icon,
                field,
                rules,
                scroll,
                list,
                hints,
                anywhere,
                ground: Rc::new(ground),
            }
        };
        let handles = (views.panel.clone(), views.field.clone());
        self.ivars().borrow_mut().views = Some(views);
        self.paint();
        self.dress();
        handles
    }

    pub(super) fn show(&self) {
        let (panel, field) = self.views();
        let size = self.ivars().borrow().metrics;
        // SAFETY: NSScreen and NSWindow's documented API.
        unsafe {
            let screen: Option<Retained<AnyObject>> = msg_send![class(c"NSScreen"), mainScreen];
            if let Some(screen) = screen {
                let frame: NSRect = msg_send![&*screen, visibleFrame];
                let x = frame.origin.x + (frame.size.width - size.width) / 2.0;
                let y =
                    (frame.origin.y + frame.size.height * 0.78 - size.height).max(frame.origin.y);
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
