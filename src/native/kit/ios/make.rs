//! Building each UIKit control: the view for a kind, wired to its
//! target.

use super::*;

pub(super) fn make(kind: Kind, context: ComponentContext) -> Box<dyn NativeComponent> {
    let mtm = MainThreadMarker::new().expect("components are made on the main thread");
    let target = Target::new(mtm, kind, context.clone());
    // SAFETY: each control's documented initializer, then UIControl's
    // target-action registration.
    let view: Retained<UIView> = unsafe {
        let view: Retained<UIView> = match kind {
            Kind::Popup => {
                // UIButtonTypeSystem.
                let b: Retained<UIView> = msg_send![class(c"UIButton"), buttonWithType: 1_isize];
                let _: () = msg_send![&*b, setShowsMenuAsPrimaryAction: true];
                let _: () = msg_send![&*b, setChangesSelectionAsPrimaryAction: true];
                b
            }
            Kind::Progress => {
                // UIProgressViewStyleDefault.
                msg_send![msg_send![class(c"UIProgressView"), alloc], initWithProgressViewStyle: 0_isize]
            }
            Kind::GlassButton => msg_send![class(c"UIButton"), buttonWithType: 1_isize],
            Kind::GlassBar => {
                // UIGlassEffectStyleRegular; iOS before 26 gets the
                // system material.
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
                // UIStackViewDistributionFillEqually; flexible width
                // and height.
                let _: () = msg_send![&*stack, setDistribution: 1_isize];
                let _: () = msg_send![&*stack, setAutoresizingMask: 2_usize | 16_usize];
                let content: Retained<AnyObject> = msg_send![&*bar, contentView];
                let _: () = msg_send![&*content, addSubview: &*stack];
                bar
            }
            Kind::Spinner => {
                // UIActivityIndicatorViewStyleMedium.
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
                    // Checkbox, radio and tabs: never asked for here.
                    _ => c"UIView",
                };
                msg_send![msg_send![class(name), alloc], init]
            }
        };
        let v: &AnyObject = &view;
        if kind == Kind::Date {
            // UIDatePickerModeDate.
            let _: () = msg_send![v, setDatePickerMode: 1_isize];
        }
        if kind == Kind::Text {
            // UITextBorderStyleRoundedRect.
            let _: () = msg_send![v, setBorderStyle: 3_isize];
        }
        if matches!(kind, Kind::Text | Kind::Search) {
            // UIReturnKeyDone, UIReturnKeySearch.
            let key: isize = if kind == Kind::Search { 6 } else { 9 };
            let _: () = msg_send![v, setReturnKeyType: key];
            let _: () = msg_send![
                v,
                addTarget: &*target,
                action: sel!(finish:),
                forControlEvents: EDITING_DID_END_ON_EXIT
            ];
        }
        let events = match kind {
            Kind::GlassButton => PRIMARY_ACTION,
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
