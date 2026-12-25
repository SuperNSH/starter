//! The kit's UIKit controls: one target class for them all, and the
//! control each kind shows.

use std::rc::Rc;

use nsh_core::JsonValue;
use nsh_platform_ios::{ComponentContext, Components, NativeComponent};
use objc2::{
    DefinedClass, MainThreadMarker, MainThreadOnly, define_class, msg_send,
    rc::Retained,
    runtime::{AnyClass, AnyObject, NSObject},
    sel,
};
use objc2_core_foundation::{CGRect, CGSize};
use objc2_ui_kit::{NSDirectionalEdgeInsets, UIView};

use super::objc::{
    PRIMARY_ACTION, class, color, hour_locale, label_title, ns_string, painted_symbol, rust_string,
};
use super::typography;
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
                    Kind::Slider => {
                        let v: f32 = msg_send![sender, value];
                        serde_json::json!({ "value": v })
                    }
                    Kind::Stepper => {
                        let v: f64 = msg_send![sender, value];
                        serde_json::json!({ "value": v })
                    }
                    Kind::Date => {
                        let date: Retained<AnyObject> = msg_send![sender, date];
                        let v: f64 = msg_send![&*date, timeIntervalSince1970];
                        serde_json::json!({ "value": v })
                    }
                    Kind::Color => {
                        let c: Option<Retained<AnyObject>> = msg_send![sender, selectedColor];
                        let Some(c) = c else { return };
                        let (mut r, mut g, mut b, mut a) = (0.0_f64, 0.0_f64, 0.0_f64, 0.0_f64);
                        let _: bool = msg_send![
                            &*c,
                            getRed: &mut r,
                            green: &mut g,
                            blue: &mut b,
                            alpha: &mut a
                        ];
                        serde_json::json!({ "rgb": [r, g, b] })
                    }
                    Kind::GlassButton | Kind::GlassBar => {
                        let tag: isize = msg_send![sender, tag];
                        serde_json::json!({ "index": tag })
                    }
                    Kind::Checkbox => {
                        let tag: isize = msg_send![sender, tag];
                        serde_json::json!({ "on": tag == 0 })
                    }
                    Kind::Text | Kind::Search => {
                        let s: Option<Retained<AnyObject>> = msg_send![sender, text];
                        serde_json::json!({ "text": rust_string(s.as_deref()) })
                    }
                    _ => return,
                }
            };
            ivars.context.emit("change", data);
        }

        #[unsafe(method(finish:))]
        fn finish(&self, sender: &AnyObject) {
            // SAFETY: UIResponder's documented method on the field.
            let _: bool = unsafe { msg_send![sender, resignFirstResponder] };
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

const TOUCH_HEIGHT: f64 = 44.0;
const INDICATOR_POPUP: isize = 2;
const CORNER_CAPSULE: isize = 4;
const ALIGN_LEADING: isize = 4;
const CHECKBOX_SYMBOL_POINTS: f64 = 22.0;
const CHECKBOX_GAP: f64 = 12.0;
const POPUP_INSETS: NSDirectionalEdgeInsets = NSDirectionalEdgeInsets {
    top: 12.0,
    leading: 16.0,
    bottom: 12.0,
    trailing: 16.0,
};
const CHECKBOX_INSETS: NSDirectionalEdgeInsets = NSDirectionalEdgeInsets {
    top: 12.0,
    leading: 0.0,
    bottom: 12.0,
    trailing: 0.0,
};

struct Control {
    kind: Kind,
    view: Retained<UIView>,
    target: Retained<Target>,
    context: ComponentContext,
    props: Props,
    built: Vec<String>,
    built_selected: isize,
}

impl Control {
    /// Rebuilds the pop-up's menu when its items or selection change: a
    /// disabled button with no menu for an all-blank list.
    unsafe fn rebuild_menu(&mut self) {
        if self.built == self.props.items && self.built_selected == self.props.selected {
            return;
        }
        self.built = self.props.items.clone();
        self.built_selected = self.props.selected;
        let enabled: Vec<bool> = self
            .props
            .items
            .iter()
            .map(|item| !item.trim().is_empty())
            .collect();
        // SAFETY: the caller's promise that `view` is the pop-up button;
        // UIAction, UIMenu and NSArray's documented factories.
        unsafe {
            if !enabled.iter().any(|on| *on) {
                let none: Option<&AnyObject> = None;
                let view: &AnyObject = &self.view;
                let _: () = msg_send![view, setMenu: none];
                let _: () = msg_send![view, setEnabled: false];
                return;
            }
            let view: &AnyObject = &self.view;
            let _: () = msg_send![view, setEnabled: true];
            let mut actions: Vec<Retained<AnyObject>> = Vec::new();
            for (at, item) in self.props.items.iter().enumerate() {
                let context = self.context.clone();
                let handler = block2::RcBlock::new(move |_: *mut AnyObject| {
                    context.emit("change", serde_json::json!({ "index": at }));
                });
                let none: Option<&AnyObject> = None;
                let action: Retained<AnyObject> = msg_send![
                    class(c"UIAction"),
                    actionWithTitle: &*ns_string(item),
                    image: none,
                    identifier: none,
                    handler: &*handler
                ];
                if !enabled[at] {
                    let _: () = msg_send![&*action, setAttributes: 1_usize];
                }
                if enabled[at] && self.props.selected >= 0 && at == self.props.selected as usize {
                    let _: () = msg_send![&*action, setState: 1_isize];
                }
                actions.push(action);
            }
            let ptrs: Vec<*const AnyObject> = actions.iter().map(Retained::as_ptr).collect();
            let list: Retained<AnyObject> = msg_send![
                class(c"NSArray"),
                arrayWithObjects: ptrs.as_ptr(),
                count: ptrs.len()
            ];
            let menu: Retained<AnyObject> = msg_send![class(c"UIMenu"), menuWithChildren: &*list];
            let _: () = msg_send![view, setMenu: &*menu];
        }
    }

    /// Rebuilds the glass bar's symbol buttons when its items change.
    unsafe fn rebuild_bar(&mut self) {
        if self.built == self.props.items {
            return;
        }
        self.built = self.props.items.clone();
        // SAFETY: the caller's promise that `view` is the bar made in
        // `make`; UIVisualEffectView, UIStackView, UIButton and UIImage's
        // documented API.
        unsafe {
            let content: Retained<AnyObject> = msg_send![&*self.view, contentView];
            let subviews: Retained<AnyObject> = msg_send![&*content, subviews];
            let stack: Retained<AnyObject> = msg_send![&*subviews, firstObject];
            let old: Retained<AnyObject> = msg_send![&*stack, arrangedSubviews];
            let count: usize = msg_send![&*old, count];
            for at in 0..count {
                let b: Retained<AnyObject> = msg_send![&*old, objectAtIndex: at];
                let _: () = msg_send![&*b, removeFromSuperview];
            }
            for (at, symbol) in self.props.items.iter().enumerate() {
                let b: Retained<AnyObject> = msg_send![class(c"UIButton"), buttonWithType: 1_isize];
                let image: Option<Retained<AnyObject>> =
                    msg_send![class(c"UIImage"), systemImageNamed: &*ns_string(symbol)];
                let _: () = msg_send![&*b, setImage: image.as_deref(), forState: 0_usize];
                if let Some(name) = self.props.bodies.get(at) {
                    let _: () = msg_send![&*b, setAccessibilityLabel: &*ns_string(name)];
                }
                let _: () = msg_send![&*b, setTag: at as isize];
                let _: () = msg_send![
                    &*b,
                    addTarget: &*self.target,
                    action: sel!(act:),
                    forControlEvents: PRIMARY_ACTION
                ];
                let _: () = msg_send![&*stack, addArrangedSubview: &*b];
            }
        }
    }

    /// Applies every prop to the view and reports the size it needs.
    fn apply(&mut self) {
        if self.kind == Kind::Popup {
            // SAFETY: a pop-up is a UIButton.
            unsafe { self.rebuild_menu() };
        }
        if self.kind == Kind::GlassBar {
            // SAFETY: made as the bar in `make`.
            unsafe { self.rebuild_bar() };
        }
        let view: &AnyObject = &self.view;
        let props = &self.props;
        let tint = props.tint.map(color);
        // SAFETY: each call is the documented UIKit API (iOS 15 and
        // later) of the control `kind` made, which is `view`.
        unsafe {
            match self.kind {
                Kind::Slider => {
                    let _: () = msg_send![view, setMinimumValue: props.min as f32];
                    let _: () = msg_send![view, setMaximumValue: props.max as f32];
                    let _: () = msg_send![view, setValue: props.value as f32, animated: false];
                    if let Some(tint) = &tint {
                        let _: () = msg_send![view, setMinimumTrackTintColor: &**tint];
                    }
                }
                Kind::Stepper => {
                    let _: () = msg_send![view, setMinimumValue: props.min];
                    let _: () = msg_send![view, setMaximumValue: props.max];
                    let _: () = msg_send![view, setStepValue: props.step];
                    let _: () = msg_send![view, setValue: props.value];
                }
                Kind::Checkbox => {
                    let configs = class(c"UIButtonConfiguration");
                    let config: Retained<AnyObject> = msg_send![configs, plainButtonConfiguration];
                    let on_colour = match &tint {
                        Some(tint) => tint.clone(),
                        None => msg_send![view, tintColor],
                    };
                    let off_colour: Retained<AnyObject> =
                        msg_send![class(c"UIColor"), secondaryLabelColor];
                    let image = if props.on {
                        painted_symbol("checkmark.square.fill", &on_colour)
                    } else {
                        painted_symbol("square", &off_colour)
                    };
                    let symbols: Retained<AnyObject> = msg_send![
                        class(c"UIImageSymbolConfiguration"),
                        configurationWithPointSize: CHECKBOX_SYMBOL_POINTS
                    ];
                    let label: Retained<AnyObject> = msg_send![class(c"UIColor"), labelColor];
                    let _: () = msg_send![&*config, setImage: image.as_deref()];
                    let _: () =
                        msg_send![&*config, setPreferredSymbolConfigurationForImage: &*symbols];
                    let _: () = msg_send![&*config, setImagePadding: CHECKBOX_GAP];
                    let _: () =
                        msg_send![&*config, setAttributedTitle: &*label_title(&props.title)];
                    let _: () = msg_send![&*config, setBaseForegroundColor: &*label];
                    let _: () = msg_send![&*config, setContentInsets: CHECKBOX_INSETS];
                    let _: () = msg_send![view, setConfiguration: &*config];
                    let _: () = msg_send![view, setContentHorizontalAlignment: ALIGN_LEADING];
                    let _: () = msg_send![view, setTag: isize::from(props.on)];
                }
                Kind::Progress => {
                    let _: () = msg_send![view, setProgress: props.value as f32, animated: false];
                    if let Some(tint) = &tint {
                        let _: () = msg_send![view, setProgressTintColor: &**tint];
                    }
                }
                Kind::Date => {
                    let style: isize = if props.style == "calendar" { 3 } else { 2 };
                    let mode: isize = if props.style == "time" { 0 } else { 1 };
                    let _: () = msg_send![view, setDatePickerMode: mode];
                    let _: () = msg_send![view, setPreferredDatePickerStyle: style];
                    let _: () = msg_send![view, setContentHorizontalAlignment: ALIGN_LEADING];
                    if !props.hour_cycle.is_empty() {
                        let _: () = msg_send![view, setLocale: &*hour_locale(&props.hour_cycle)];
                    }
                    if props.has_date {
                        let date: Retained<AnyObject> = msg_send![
                            class(c"NSDate"),
                            dateWithTimeIntervalSince1970: props.value
                        ];
                        let _: () = msg_send![view, setDate: &*date];
                    }
                    if let Some(tint) = &tint {
                        let _: () = msg_send![view, setTintColor: &**tint];
                    }
                }
                Kind::Color => {
                    if let Some(c) = props.color {
                        let _: () = msg_send![view, setSelectedColor: &*color(c)];
                    }
                }
                Kind::Text | Kind::Search => {
                    let font = typography::control_font(typography::REGULAR);
                    let _: () = msg_send![view, setFont: &*font];
                    let _: () = msg_send![view, setPlaceholder: &*ns_string(&props.placeholder)];
                    let now: Option<Retained<AnyObject>> = msg_send![view, text];
                    if rust_string(now.as_deref()) != props.text {
                        let _: () = msg_send![view, setText: &*ns_string(&props.text)];
                    }
                    if let Some(tint) = &tint {
                        let _: () = msg_send![view, setTintColor: &**tint];
                    }
                }
                Kind::Popup => {
                    let configs = class(c"UIButtonConfiguration");
                    let config: Retained<AnyObject> =
                        if configs.responds_to(sel!(glassButtonConfiguration)) {
                            msg_send![configs, glassButtonConfiguration]
                        } else {
                            msg_send![configs, grayButtonConfiguration]
                        };
                    let shown = usize::try_from(props.selected)
                        .ok()
                        .and_then(|at| props.items.get(at))
                        .map_or("", String::as_str);
                    let label: Retained<AnyObject> = msg_send![class(c"UIColor"), labelColor];
                    let _: () = msg_send![&*config, setAttributedTitle: &*label_title(shown)];
                    let _: () = msg_send![&*config, setBaseForegroundColor: &*label];
                    let _: () = msg_send![&*config, setIndicator: INDICATOR_POPUP];
                    let _: () = msg_send![&*config, setCornerStyle: CORNER_CAPSULE];
                    let _: () = msg_send![&*config, setContentInsets: POPUP_INSETS];
                    let _: () = msg_send![view, setConfiguration: &*config];
                    if let Some(tint) = &tint {
                        let _: () = msg_send![view, setTintColor: &**tint];
                    }
                }
                Kind::Spinner => {
                    if let Some(tint) = &tint {
                        let _: () = msg_send![view, setColor: &**tint];
                    }
                }
                Kind::GlassButton => {
                    let configs = class(c"UIButtonConfiguration");
                    let prominent = props.style == "prominent";
                    let config: Retained<AnyObject> = if prominent
                        && configs.responds_to(sel!(prominentGlassButtonConfiguration))
                    {
                        msg_send![configs, prominentGlassButtonConfiguration]
                    } else if configs.responds_to(sel!(glassButtonConfiguration)) {
                        msg_send![configs, glassButtonConfiguration]
                    } else if prominent {
                        msg_send![configs, filledButtonConfiguration]
                    } else {
                        msg_send![configs, grayButtonConfiguration]
                    };
                    if !props.title.is_empty() {
                        let _: () = msg_send![
                            &*config,
                            setAttributedTitle: &*label_title(&props.title)
                        ];
                    }
                    if !props.symbol.is_empty() {
                        let image: Option<Retained<AnyObject>> = msg_send![
                            class(c"UIImage"),
                            systemImageNamed: &*ns_string(&props.symbol)
                        ];
                        let _: () = msg_send![&*config, setImage: image.as_deref()];
                        let _: () = msg_send![&*config, setImagePadding: 8.0_f64];
                    }
                    let _: () = msg_send![view, setConfiguration: &*config];
                    if let Some(tint) = &tint {
                        let _: () = msg_send![view, setTintColor: &**tint];
                    }
                }
                Kind::GlassBar => {
                    if let Some(glass) = AnyClass::get(c"UIGlassEffect") {
                        let style = isize::from(props.style == "clear");
                        let effect: Retained<AnyObject> = msg_send![glass, effectWithStyle: style];
                        let _: () = msg_send![view, setEffect: &*effect];
                    }
                    let content: Retained<AnyObject> = msg_send![view, contentView];
                    let bounds: CGRect = msg_send![&*content, bounds];
                    let subviews: Retained<AnyObject> = msg_send![&*content, subviews];
                    let stack: Retained<AnyObject> = msg_send![&*subviews, firstObject];
                    let _: () = msg_send![&*stack, setFrame: bounds];
                }
                _ => {}
            }
            let size: CGSize = msg_send![view, intrinsicContentSize];
            let (w, h) = match self.kind {
                Kind::Progress => (0.0, 4.0),
                Kind::Text | Kind::Search => (0.0, size.height.max(36.0)),
                Kind::Color => (36.0, 36.0),
                Kind::GlassBar => (props.items.len() as f64 * 44.0 + 16.0, 48.0),
                Kind::Popup | Kind::Checkbox => {
                    (size.width.max(0.0), size.height.max(TOUCH_HEIGHT))
                }
                _ => (size.width.max(0.0), size.height.max(0.0)),
            };
            self.context.set_size(w as f32, h as f32);
        }
    }
}

impl NativeComponent for Control {
    fn view(&self) -> &UIView {
        &self.view
    }

    fn set_prop(&mut self, name: &str, value: Option<&JsonValue>) {
        if self.props.take(name, value) {
            self.apply();
        }
    }
}

/// Registers the kinds iOS has a view for (not the radio group, the tab
/// view or the material, which are macOS's).
pub(super) fn register(components: &Components) {
    for (name, kind) in crate::native::props::KINDS {
        if matches!(kind, Kind::Radio | Kind::Tabs | Kind::Material) {
            continue;
        }
        components.register(
            name,
            Rc::new(move |context: ComponentContext| make(kind, context)),
        );
    }
}
