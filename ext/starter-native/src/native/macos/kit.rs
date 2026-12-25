//! The kit's AppKit controls: one target class for them all, and the
//! control each kind shows.

use std::rc::Rc;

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
    objc2_foundation::{NSPoint, NSRect, NSSize},
};

use super::objc::{
    FAMILY, MEDIUM, REGULAR, class, color, font, hour_locale, label_title, ns_string, string_value,
};
use crate::native::props::{Kind, Props};

mod make;

use make::make;

struct Ivars {
    kind: Kind,
    context: ComponentContext,
}

define_class!(
    // SAFETY: NSObject has no subclassing requirements; the target only
    // emits events through its context.
    #[unsafe(super(NSObject))]
    #[thread_kind = MainThreadOnly]
    #[name = "NshStarterKitTarget"]
    #[ivars = Ivars]
    struct Target;

    impl Target {
        #[unsafe(method(act:))]
        fn act(&self, sender: &AnyObject) {
            let ivars = self.ivars();
            // SAFETY: each read is the documented getter of the control
            // `kind` made, which is `sender`.
            let data = unsafe {
                match ivars.kind {
                    Kind::Slider | Kind::Stepper => {
                        let v: f64 = msg_send![sender, doubleValue];
                        serde_json::json!({ "value": v })
                    }
                    Kind::Checkbox => {
                        let state: isize = msg_send![sender, state];
                        serde_json::json!({ "on": state == 1 })
                    }
                    Kind::Radio | Kind::GlassButton | Kind::GlassBar => {
                        let tag: isize = msg_send![sender, tag];
                        serde_json::json!({ "index": tag })
                    }
                    Kind::Popup => {
                        let at: isize = msg_send![sender, indexOfSelectedItem];
                        serde_json::json!({ "index": at })
                    }
                    Kind::Date => {
                        let date: Option<Retained<AnyObject>> = msg_send![sender, dateValue];
                        let Some(date) = date else { return };
                        let v: f64 = msg_send![&*date, timeIntervalSince1970];
                        serde_json::json!({ "value": v })
                    }
                    Kind::Color => {
                        let color: Retained<AnyObject> = msg_send![sender, color];
                        let space: Retained<AnyObject> =
                            msg_send![class(c"NSColorSpace"), sRGBColorSpace];
                        let srgb: Option<Retained<AnyObject>> =
                            msg_send![&*color, colorUsingColorSpace: &*space];
                        let Some(c) = srgb else { return };
                        let r: f64 = msg_send![&*c, redComponent];
                        let g: f64 = msg_send![&*c, greenComponent];
                        let b: f64 = msg_send![&*c, blueComponent];
                        serde_json::json!({ "rgb": [r, g, b] })
                    }
                    Kind::Text | Kind::Search => {
                        serde_json::json!({ "text": string_value(sender) })
                    }
                    Kind::Tabs => {
                        let at: isize = msg_send![sender, selectedSegment];
                        serde_json::json!({ "index": at })
                    }
                    Kind::Progress | Kind::Spinner | Kind::Material => return,
                }
            };
            ivars.context.emit("change", data);
        }

        #[unsafe(method(controlTextDidChange:))]
        fn text_changed(&self, note: &AnyObject) {
            // SAFETY: NSNotification's `object`, here the text field.
            let field: Option<Retained<AnyObject>> = unsafe { msg_send![note, object] };
            if let Some(field) = field {
                // SAFETY: the notification's object is the text field whose
                // delegate is this target.
                let text = unsafe { string_value(&field) };
                self.ivars()
                    .context
                    .emit("change", serde_json::json!({ "text": text }));
            }
        }
    }
);

impl Target {
    fn new(mtm: MainThreadMarker, kind: Kind, context: ComponentContext) -> Retained<Self> {
        let this = Self::alloc(mtm).set_ivars(Ivars { kind, context });
        // SAFETY: NSObject's designated initializer.
        unsafe { msg_send![super(this), init] }
    }
}

const ICON_BUTTON: f64 = 32.0;
const TITLE_POINTS: f64 = 14.0;
const POPUP_MIN_HEIGHT: f64 = 32.0;
const CONTROL_SIZE_LARGE: usize = 3;
const CONTROL_SIZE_EXTRA_LARGE: usize = 4;

fn popup_control_size() -> usize {
    if glass() {
        CONTROL_SIZE_EXTRA_LARGE
    } else {
        CONTROL_SIZE_LARGE
    }
}

fn glass() -> bool {
    AnyClass::get(c"NSGlassEffectView").is_some()
}

fn rect(w: f64, h: f64) -> NSRect {
    NSRect::new(NSPoint::new(0.0, 0.0), NSSize::new(w, h))
}

struct Control {
    kind: Kind,
    view: Retained<NSView>,
    target: Retained<Target>,
    context: ComponentContext,
    props: Props,
    built: Vec<String>,
    tabs: Option<(Retained<AnyObject>, Retained<AnyObject>)>,
}

impl Control {
    unsafe fn rebuild_items(&mut self) {
        let wanted: Vec<String> = self
            .props
            .items
            .iter()
            .chain(&self.props.bodies)
            .cloned()
            .collect();
        if self.built == wanted {
            return;
        }
        self.built = wanted;
        let view: &AnyObject = &self.view;
        // SAFETY: the caller's promise that `view` is the control `kind`
        // made; each call is that control's documented API.
        unsafe {
            match self.kind {
                Kind::Radio => {
                    let old: Retained<AnyObject> = msg_send![view, arrangedSubviews];
                    let count: usize = msg_send![&*old, count];
                    for at in 0..count {
                        let radio: Retained<AnyObject> = msg_send![&*old, objectAtIndex: at];
                        let _: () = msg_send![&*radio, removeFromSuperview];
                    }
                    for (at, item) in self.props.items.iter().enumerate() {
                        let radio: Retained<AnyObject> = msg_send![
                            class(c"NSButton"),
                            radioButtonWithTitle: &*ns_string(item),
                            target: &*self.target,
                            action: sel!(act:)
                        ];
                        let _: () = msg_send![&*radio, setTag: at as isize];
                        let _: () = msg_send![view, addArrangedSubview: &*radio];
                    }
                }
                Kind::GlassBar => {
                    let stack: Retained<AnyObject> = if glass() {
                        msg_send![view, contentView]
                    } else {
                        let subviews: Retained<AnyObject> = msg_send![view, subviews];
                        msg_send![&*subviews, firstObject]
                    };
                    let old: Retained<AnyObject> = msg_send![&*stack, arrangedSubviews];
                    let count: usize = msg_send![&*old, count];
                    for at in 0..count {
                        let b: Retained<AnyObject> = msg_send![&*old, objectAtIndex: at];
                        let _: () = msg_send![&*b, removeFromSuperview];
                    }
                    for (at, symbol) in self.props.items.iter().enumerate() {
                        let name = self.props.bodies.get(at).cloned().unwrap_or_default();
                        let image: Option<Retained<AnyObject>> = msg_send![
                            class(c"NSImage"),
                            imageWithSystemSymbolName: &*ns_string(symbol),
                            accessibilityDescription: &*ns_string(&name)
                        ];
                        let Some(image) = image else { continue };
                        let b: Retained<AnyObject> = msg_send![
                            class(c"NSButton"),
                            buttonWithImage: &*image,
                            target: &*self.target,
                            action: sel!(act:)
                        ];
                        let _: () = msg_send![&*b, setBordered: false];
                        let _: () = msg_send![&*b, setTag: at as isize];
                        let _: () = msg_send![&*b, setToolTip: &*ns_string(&name)];
                        let _: () = msg_send![&*stack, addArrangedSubview: &*b];
                    }
                }
                Kind::Popup => {
                    let _: () = msg_send![view, removeAllItems];
                    for item in &self.props.items {
                        let _: () = msg_send![view, addItemWithTitle: &*ns_string(item)];
                    }
                }
                Kind::Tabs => {
                    if let Some((segmented, _)) = &self.tabs {
                        let n = self.props.items.len() as isize;
                        let _: () = msg_send![&**segmented, setSegmentCount: n];
                        for (at, item) in self.props.items.iter().enumerate() {
                            let _: () = msg_send![
                                &**segmented,
                                setLabel: &*ns_string(item),
                                forSegment: at as isize
                            ];
                        }
                        let _: () = msg_send![&**segmented, sizeToFit];
                    }
                }
                _ => {}
            }
        }
    }

    fn apply(&mut self) {
        // SAFETY: the view is the control `kind` made.
        unsafe { self.rebuild_items() };
        let view: &AnyObject = &self.view;
        let props = &self.props;
        let tint = props.tint.map(color);
        // SAFETY: each call is the documented AppKit API (macOS 11 and
        // later) of the control `kind` made.
        unsafe {
            match self.kind {
                Kind::Slider => {
                    let _: () = msg_send![view, setVertical: props.vertical];
                    let _: () = msg_send![view, setMinValue: props.min];
                    let _: () = msg_send![view, setMaxValue: props.max];
                    let _: () = msg_send![view, setDoubleValue: props.value];
                    if let Some(tint) = &tint {
                        let _: () = msg_send![view, setTrackFillColor: &**tint];
                    }
                }
                Kind::Stepper => {
                    let _: () = msg_send![view, setMinValue: props.min];
                    let _: () = msg_send![view, setMaxValue: props.max];
                    let _: () = msg_send![view, setIncrement: props.step];
                    let _: () = msg_send![view, setDoubleValue: props.value];
                }
                Kind::Checkbox => {
                    let title = label_title(&props.title, TITLE_POINTS);
                    let _: () = msg_send![view, setAttributedTitle: &*title];
                    let _: () = msg_send![view, setState: isize::from(props.on)];
                    let _: () = msg_send![view, setContentTintColor: tint.as_deref()];
                }
                Kind::Radio => {
                    let radios: Retained<AnyObject> = msg_send![view, arrangedSubviews];
                    let count: usize = msg_send![&*radios, count];
                    for at in 0..count {
                        let radio: Retained<AnyObject> = msg_send![&*radios, objectAtIndex: at];
                        let on = at as isize == props.selected;
                        if let Some(item) = props.items.get(at) {
                            let title = label_title(item, TITLE_POINTS);
                            let _: () = msg_send![&*radio, setAttributedTitle: &*title];
                        }
                        let _: () = msg_send![&*radio, setState: isize::from(on)];
                        let _: () = msg_send![&*radio, setContentTintColor: tint.as_deref()];
                    }
                }
                Kind::Popup => {
                    let _: () = msg_send![view, selectItemAtIndex: props.selected.max(0)];
                }
                Kind::Progress => {
                    let _: () = msg_send![view, setDoubleValue: props.value];
                }
                Kind::Spinner => {}
                Kind::GlassButton => {
                    let _: () = msg_send![view, setTitle: &*ns_string(&props.title)];
                    let _: () = msg_send![view, setFont: &*font(FAMILY, TITLE_POINTS, MEDIUM)];
                    if glass() {
                        let _: () = msg_send![view, setBezelStyle: 16_usize];
                    }
                    let none: Option<&AnyObject> = None;
                    let bezel = if props.style == "prominent" {
                        tint.as_deref()
                    } else {
                        none
                    };
                    let _: () = msg_send![view, setBezelColor: bezel];
                    if !props.symbol.is_empty() {
                        let image: Option<Retained<AnyObject>> = msg_send![
                            class(c"NSImage"),
                            imageWithSystemSymbolName: &*ns_string(&props.symbol),
                            accessibilityDescription: none
                        ];
                        let _: () = msg_send![view, setImage: image.as_deref()];
                        let position: usize = if props.title.is_empty() { 1 } else { 7 };
                        let _: () = msg_send![view, setImagePosition: position];
                    }
                    if props.title.is_empty() {
                        let _: () = msg_send![view, setBordered: glass()];
                        let _: () = msg_send![view, setControlSize: 3_usize];
                        if glass() {
                            let _: () = msg_send![view, setBorderShape: 3_isize];
                        }
                        if !props.text.is_empty() {
                            let name = ns_string(&props.text);
                            let _: () = msg_send![view, setToolTip: &*name];
                            let _: () = msg_send![view, setAccessibilityLabel: &*name];
                        }
                    } else {
                        let _: () = msg_send![view, setBordered: true];
                        let _: () = msg_send![view, setControlSize: 1_usize];
                        if glass() {
                            let _: () = msg_send![view, setBorderShape: 1_isize];
                        }
                    }
                }
                Kind::Material => {
                    let material: isize = match props.style.as_str() {
                        "header" => 10,
                        "sidebar" => 7,
                        "window" => 12,
                        _ => 3,
                    };
                    let _: () = msg_send![view, setMaterial: material];
                    let _: () = msg_send![view, setBlendingMode: 0_isize];
                    let _: () = msg_send![view, setState: 0_isize];
                }
                Kind::GlassBar => {
                    if glass() {
                        let style: isize = isize::from(props.style == "clear");
                        let _: () = msg_send![view, setStyle: style];
                    }
                }
                Kind::Date => {
                    let style: usize = if props.style == "calendar" { 1 } else { 0 };
                    let elements: usize = if props.style == "time" {
                        0x000c
                    } else {
                        0x00e0
                    };
                    let _: () = msg_send![view, setDatePickerStyle: style];
                    let _: () = msg_send![view, setDatePickerElements: elements];
                    if !props.hour_cycle.is_empty() {
                        let _: () = msg_send![view, setLocale: &*hour_locale(&props.hour_cycle)];
                    }
                    if props.has_date {
                        let date: Retained<AnyObject> = msg_send![
                            class(c"NSDate"),
                            dateWithTimeIntervalSince1970: props.value
                        ];
                        let _: () = msg_send![view, setDateValue: &*date];
                    }
                }
                Kind::Color => {
                    if let Some(c) = props.color {
                        let _: () = msg_send![view, setColor: &*color(c)];
                    }
                }
                Kind::Text | Kind::Search => {
                    let _: () = msg_send![
                        view,
                        setPlaceholderString: &*ns_string(&props.placeholder)
                    ];
                    if string_value(view) != props.text {
                        let _: () = msg_send![view, setStringValue: &*ns_string(&props.text)];
                    }
                }
                Kind::Tabs => {
                    if let Some((segmented, line)) = &self.tabs {
                        let _: () = msg_send![&**segmented, setSelectedSegment: props.selected];
                        if let Some(tint) = &tint {
                            let _: () =
                                msg_send![&**segmented, setSelectedSegmentBezelColor: &**tint];
                        }
                        let body = usize::try_from(props.selected)
                            .ok()
                            .and_then(|at| props.bodies.get(at))
                            .cloned()
                            .unwrap_or_default();
                        let _: () = msg_send![&**line, setStringValue: &*ns_string(&body)];
                        let bounds: NSRect = msg_send![view, bounds];
                        let frame: NSRect = msg_send![&**segmented, frame];
                        let x = ((bounds.size.width - frame.size.width) / 2.0).max(0.0);
                        let y = bounds.size.height - frame.size.height;
                        let _: () = msg_send![&**segmented, setFrameOrigin: NSPoint::new(x, y)];
                    }
                }
            }
            let size: NSSize = msg_send![view, fittingSize];
            let (w, h) = match self.kind {
                Kind::Progress => (0.0, size.height.max(20.0)),
                Kind::Spinner => (32.0, 32.0),
                Kind::GlassBar => (self.props.items.len() as f64 * 36.0 + 16.0, 44.0),
                Kind::GlassButton if self.props.title.is_empty() => (ICON_BUTTON, ICON_BUTTON),
                Kind::Color => (size.width.max(44.0), size.height.max(24.0)),
                Kind::Popup => (size.width.max(0.0), size.height.max(POPUP_MIN_HEIGHT)),
                _ => (size.width.max(0.0), size.height.max(0.0)),
            };
            self.context.set_size(w as f32, h as f32);
        }
    }
}

impl NativeComponent for Control {
    fn view(&self) -> Retained<NSView> {
        self.view.clone()
    }

    fn set_prop(&mut self, name: &str, value: Option<&JsonValue>) {
        if self.props.take(name, value) {
            self.apply();
        }
    }
}

pub(super) fn register(components: &Components) {
    for (name, kind) in crate::native::props::KINDS {
        components.register(
            name,
            Rc::new(move |context: ComponentContext| make(kind, context)),
        );
    }
}
