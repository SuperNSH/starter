//! Makes each kit control's UIKit view for its kind.

use std::ffi::CStr;

use nsh_platform_ios::{ComponentContext, NativeComponent};
use objc2::{
    MainThreadMarker, msg_send,
    rc::Retained,
    runtime::{AnyClass, AnyObject, MessageReceiver, Sel},
    sel,
};
use objc2_ui_kit::UIView;

use super::super::objc::{
    EDITING_CHANGED, EDITING_DID_END_ON_EXIT, PRIMARY_ACTION, VALUE_CHANGED, class,
};
use super::{Control, Target};
use crate::native::props::{Kind, Props};

pub(super) fn make(kind: Kind, context: ComponentContext) -> Box<dyn NativeComponent> {
    let mtm = MainThreadMarker::new().expect("components are made on the main thread");
    let target = Target::new(mtm, kind, context.clone());
    // SAFETY: each control's documented initializer, then UIControl's
    // `addTarget:action:forControlEvents:` on it.
    let view: Retained<UIView> = unsafe {
        let view: Retained<UIView> = match kind {
            Kind::Popup => {
                let b: Retained<UIView> = msg_send![class(c"UIButton"), buttonWithType: 1_isize];
                let _: () = msg_send![&*b, setShowsMenuAsPrimaryAction: true];
                b
            }
            Kind::Progress => {
                msg_send![msg_send![class(c"UIProgressView"), alloc], initWithProgressViewStyle: 0_isize]
            }
            Kind::GlassButton | Kind::Checkbox => {
                msg_send![class(c"UIButton"), buttonWithType: 1_isize]
            }
            Kind::GlassBar => {
                let effect: Retained<AnyObject> = match AnyClass::get(c"UIGlassEffect") {
                    Some(glass) => msg_send![glass, effectWithStyle: 0_isize],
                    None => msg_send![class(c"UIBlurEffect"), effectWithStyle: 8_isize],
                };
                let bar: Retained<UIView> = msg_send![
                    msg_send![class(c"UIVisualEffectView"), alloc],
                    initWithEffect: &*effect
                ];
                let layer: Retained<AnyObject> = msg_send![&*bar, layer];
                let _: () = msg_send![&*layer, setCornerRadius: 24.0_f64];
                let _: () = msg_send![&*bar, setClipsToBounds: true];
                let stack: Retained<AnyObject> =
                    msg_send![msg_send![class(c"UIStackView"), alloc], init];
                let _: () = msg_send![&*stack, setDistribution: 1_isize];
                let _: () = msg_send![&*stack, setAutoresizingMask: 2_usize | 16_usize];
                let content: Retained<AnyObject> = msg_send![&*bar, contentView];
                let _: () = msg_send![&*content, addSubview: &*stack];
                bar
            }
            Kind::Spinner => {
                let s: Retained<UIView> = msg_send![
                    msg_send![class(c"UIActivityIndicatorView"), alloc],
                    initWithActivityIndicatorStyle: 100_isize
                ];
                let _: () = msg_send![&*s, startAnimating];
                s
            }
            _ => {
                let name: &CStr = match kind {
                    Kind::Slider => c"UISlider",
                    Kind::Stepper => c"UIStepper",
                    Kind::Date => c"UIDatePicker",
                    Kind::Color => c"UIColorWell",
                    Kind::Text => c"UITextField",
                    Kind::Search => c"UISearchTextField",
                    _ => c"UIView",
                };
                msg_send![msg_send![class(name), alloc], init]
            }
        };
        let v: &AnyObject = &view;
        if kind == Kind::Date {
            set_integer(v, sel!(setDatePickerMode:), 1);
        }
        if kind == Kind::Text {
            set_integer(v, sel!(setBorderStyle:), 3);
        }
        if matches!(kind, Kind::Text | Kind::Search) {
            set_integer(
                v,
                sel!(setReturnKeyType:),
                if kind == Kind::Search { 6 } else { 9 },
            );
            let _: () = msg_send![
                v,
                addTarget: &*target,
                action: sel!(finish:),
                forControlEvents: EDITING_DID_END_ON_EXIT
            ];
        }
        let events = match kind {
            Kind::GlassButton | Kind::Checkbox => PRIMARY_ACTION,
            Kind::Text | Kind::Search => EDITING_CHANGED,
            Kind::Slider | Kind::Stepper | Kind::Date | Kind::Color => VALUE_CHANGED,
            _ => 0,
        };
        if events != 0 {
            let _: () = msg_send![
                v,
                addTarget: &*target,
                action: sel!(act:),
                forControlEvents: events
            ];
        }
        view
    };
    let mut control = Control {
        kind,
        view,
        target,
        context,
        props: Props::new(),
        built: Vec::new(),
        built_selected: -2,
    };
    control.apply();
    Box::new(control)
}

/// Sets an integer property through its setter when `view`'s class
/// implements it: UIKit answers some text input traits by forwarding, which
/// a checked message send rejects.
unsafe fn set_integer(view: &AnyObject, setter: Sel, value: isize) {
    if view.class().instance_method(setter).is_none() {
        log::debug!("{} has no -{setter}; left at its default", view.class());
        return;
    }
    // SAFETY: the caller's promise that `setter` takes one NSInteger.
    let _: () = unsafe { view.send_message(setter, (value,)) };
}
