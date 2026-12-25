//! The AppKit button, switch and segmented control (`NativeButton`,
//! `NativeSwitch`, `NativeSegmented`).

use std::rc::Rc;

use nsh_core::JsonValue;
use nsh_platform_macos::{
    ComponentContext, Components, NativeComponent,
    objc2::{
        DefinedClass, MainThreadMarker, MainThreadOnly, define_class, msg_send,
        rc::Retained,
        runtime::{AnyClass, AnyObject, NSObject, Sel},
        sel,
    },
    objc2_app_kit::NSView,
    objc2_foundation::NSSize,
};

use super::objc::{FAMILY, MEDIUM, class, color, font, ns_string};
use super::switch;
use crate::native::props::{Props, rgb, strings};
use crate::native::{NATIVE_BUTTON, NATIVE_SEGMENTED, NATIVE_SWITCH};

const TITLE_POINTS: f64 = 14.0;

#[derive(Clone, Copy, PartialEq)]
enum Kind {
    Button,
    Switch,
    Segmented,
}

const KINDS: [(&str, Kind); 3] = [
    (NATIVE_BUTTON, Kind::Button),
    (NATIVE_SWITCH, Kind::Switch),
    (NATIVE_SEGMENTED, Kind::Segmented),
];

define_class!(
    // SAFETY: NSObject has no subclassing requirements; the target only
    // emits events through its context.
    #[unsafe(super(NSObject))]
    #[thread_kind = MainThreadOnly]
    #[name = "NshStarterNativeTarget"]
    #[ivars = ComponentContext]
    struct Target;

    impl Target {
        #[unsafe(method(pressed:))]
        fn pressed(&self, _sender: &AnyObject) {
            self.ivars().emit("press", JsonValue::Null);
        }

        #[unsafe(method(switched:))]
        fn switched(&self, sender: &AnyObject) {
            // SAFETY: NSSwitch's `state` (NSControlStateValueOn is 1).
            let state: isize = unsafe { msg_send![sender, state] };
            self.ivars()
                .emit("change", serde_json::json!({ "on": state == 1 }));
        }

        #[unsafe(method(segmented:))]
        fn segmented(&self, sender: &AnyObject) {
            // SAFETY: NSSegmentedControl's `selectedSegment`.
            let index: isize = unsafe { msg_send![sender, selectedSegment] };
            self.ivars().emit("change", serde_json::json!({ "index": index }));
        }
    }
);

impl Target {
    fn new(mtm: MainThreadMarker, context: ComponentContext) -> Retained<Self> {
        let this = Self::alloc(mtm).set_ivars(context);
        // SAFETY: NSObject's designated initializer.
        unsafe { msg_send![super(this), init] }
    }
}

struct Control {
    kind: Kind,
    view: Retained<NSView>,
    _target: Retained<Target>,
    context: ComponentContext,
    props: Props,
}

impl Control {
    fn apply(&self) {
        let view: &AnyObject = &self.view;
        let props = &self.props;
        // SAFETY: each call is the documented AppKit API of the control
        // `kind` made, which is `view`.
        unsafe {
            match self.kind {
                Kind::Button => {
                    let _: () = msg_send![view, setTitle: &*ns_string(&props.title)];
                    let _: () = msg_send![view, setBezelStyle: 1_usize];
                    let _: () = msg_send![view, setBordered: props.style != "plain"];
                    let tint = props.tint.map(color);
                    let none: Option<&AnyObject> = None;
                    match (props.style.as_str(), tint.as_deref()) {
                        ("filled", Some(tint)) => {
                            let _: () = msg_send![view, setBezelColor: tint];
                            let _: () = msg_send![view, setContentTintColor: none];
                        }
                        ("tinted" | "plain", Some(tint)) => {
                            let _: () = msg_send![view, setBezelColor: none];
                            let _: () = msg_send![view, setContentTintColor: tint];
                        }
                        _ => {
                            let _: () = msg_send![view, setBezelColor: none];
                            let _: () = msg_send![view, setContentTintColor: none];
                        }
                    }
                    if !props.symbol.is_empty() {
                        let none: Option<&AnyObject> = None;
                        let image: Option<Retained<AnyObject>> = msg_send![
                            class(c"NSImage"),
                            imageWithSystemSymbolName: &*ns_string(&props.symbol),
                            accessibilityDescription: none
                        ];
                        let _: () = msg_send![view, setImage: image.as_deref()];
                        let alone = props.title.is_empty();
                        let _: () = msg_send![view, setImagePosition: if alone { 1_usize } else { 7_usize }];
                        if alone {
                            let _: () = msg_send![view, setBezelStyle: 7_usize];
                        }
                    }
                    if AnyClass::get(c"NSGlassEffectView").is_some() {
                        let glass = props.style == "glass";
                        let circle = glass && props.title.is_empty();
                        if glass {
                            let _: () = msg_send![view, setBezelStyle: 16_usize];
                        }
                        let _: () =
                            msg_send![view, setBorderShape: if circle { 3_isize } else { 0_isize }];
                    }
                }
                Kind::Switch => switch::set_tint(view, props.tint.map(color).as_deref()),
                Kind::Segmented => {
                    let count: isize = msg_send![view, segmentCount];
                    if count as usize != props.items.len() {
                        let _: () = msg_send![view, setSegmentCount: props.items.len() as isize];
                    }
                    for (at, item) in props.items.iter().enumerate() {
                        let _: () = msg_send![
                            view,
                            setLabel: &*ns_string(item),
                            forSegment: at as isize
                        ];
                    }
                    let _: () = msg_send![view, setSelectedSegment: props.selected];
                    if let Some(tint) = props.tint {
                        let _: () = msg_send![view, setSelectedSegmentBezelColor: &*color(tint)];
                    }
                }
            }
            if self.kind != Kind::Switch {
                let _: () = msg_send![view, setFont: &*font(FAMILY, TITLE_POINTS, MEDIUM)];
            }
            let size: NSSize = msg_send![view, fittingSize];
            self.context
                .set_size(size.width.max(0.0) as f32, size.height.max(0.0) as f32);
        }
    }
}

impl NativeComponent for Control {
    fn view(&self) -> Retained<NSView> {
        self.view.clone()
    }

    fn set_prop(&mut self, name: &str, value: Option<&JsonValue>) {
        let view: &AnyObject = &self.view;
        match (self.kind, name) {
            (Kind::Switch, "on") => {
                let on = value.and_then(JsonValue::as_bool).unwrap_or_default();
                // SAFETY: NSSwitch's `setState:`.
                unsafe { msg_send![view, setState: isize::from(on)] }
            }
            (Kind::Segmented, "selected") => {
                self.props.take(name, value);
                // SAFETY: NSSegmentedControl's `setSelectedSegment:`.
                unsafe { msg_send![view, setSelectedSegment: self.props.selected] }
            }
            _ => {
                let known = match name {
                    "title" => {
                        self.props.title = text(value);
                        true
                    }
                    "style" => {
                        self.props.style = text(value);
                        true
                    }
                    "symbol" => {
                        self.props.symbol = text(value);
                        true
                    }
                    "tint" => {
                        self.props.tint = rgb(value);
                        true
                    }
                    "items" => {
                        self.props.items = strings(value);
                        true
                    }
                    _ => false,
                };
                if known {
                    self.apply();
                }
            }
        }
    }
}

fn text(value: Option<&JsonValue>) -> String {
    value
        .and_then(JsonValue::as_str)
        .unwrap_or_default()
        .to_owned()
}

fn make(kind: Kind, context: ComponentContext) -> Box<dyn NativeComponent> {
    let mtm = MainThreadMarker::new().expect("components are made on the main thread");
    let target = Target::new(mtm, context.clone());
    let (made_of, action): (&AnyClass, Sel) = match kind {
        Kind::Button => (class(c"NSButton"), sel!(pressed:)),
        Kind::Switch => (switch::switch_class(), sel!(switched:)),
        Kind::Segmented => (class(c"NSSegmentedControl"), sel!(segmented:)),
    };
    // SAFETY: the control's initializer, then NSControl's documented
    // setters on it.
    let control: Retained<NSView> = unsafe {
        let control: Retained<NSView> = msg_send![msg_send![made_of, alloc], init];
        let _: () = msg_send![&*control, setTarget: &*target];
        let _: () = msg_send![&*control, setAction: action];
        if kind == Kind::Segmented {
            let _: () = msg_send![&*control, setTrackingMode: 0_usize];
        }
        control
    };
    let component = Control {
        kind,
        view: control,
        _target: target,
        context,
        props: Props {
            selected: -1,
            ..Props::default()
        },
    };
    component.apply();
    Box::new(component)
}

pub(super) fn register(components: &Components) {
    for (name, kind) in KINDS {
        components.register(
            name,
            Rc::new(move |context: ComponentContext| make(kind, context)),
        );
    }
}
