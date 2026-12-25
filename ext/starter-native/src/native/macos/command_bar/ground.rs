use nsh_core::JsonValue;
use nsh_platform_macos::{
    objc2::{
        DefinedClass, msg_send,
        rc::Retained,
        runtime::{AnyClass, AnyObject},
        sel,
    },
    objc2_app_kit::NSView,
};

use super::super::objc::color;
use super::Controller;
use super::views::{class, rect};

#[derive(Clone, Copy, Default, PartialEq)]
enum Kind {
    Glass,
    Frost,
    #[default]
    Plain,
}

#[derive(Clone, Copy, Default)]
pub(super) struct Dress {
    kind: Kind,
    fill: [f64; 3],
    alpha: f64,
}

impl Dress {
    pub(super) fn set(&mut self, name: &str, value: Option<&JsonValue>) {
        match name {
            "ground" => {
                self.kind = match value.and_then(JsonValue::as_str) {
                    Some("glass") => Kind::Glass,
                    Some("frost") => Kind::Frost,
                    _ => Kind::Plain,
                }
            }
            "fill" => {
                let channel = |at: usize| value.and_then(|v| v.get(at)?.as_f64());
                self.fill = [0, 1, 2].map(|at| channel(at).unwrap_or_default());
            }
            _ => self.alpha = value.and_then(JsonValue::as_f64).unwrap_or(1.0),
        }
    }
}

pub(super) struct Ground {
    glass: Option<Retained<AnyObject>>,
    frost: Retained<AnyObject>,
    fill: Retained<AnyObject>,
}

impl Ground {
    pub(super) fn new(root: &NSView) -> Self {
        let frame = rect(0.0, 0.0, 0.0, 0.0);
        // SAFETY: NSGlassEffectView, NSVisualEffectView, NSBox, CALayer and NSColor's
        // documented API, on the main thread.
        unsafe {
            let glass = AnyClass::get(c"NSGlassEffectView").map(|glass| {
                let view: Retained<AnyObject> =
                    msg_send![msg_send![glass, alloc], initWithFrame: frame];
                let _: () = msg_send![&*view, setStyle: 1_isize];
                if view.class().responds_to(sel!(set_variant:)) {
                    let _: () = msg_send![&*view, set_variant: 3_isize];
                }
                let inner: Retained<NSView> =
                    msg_send![msg_send![class(c"NSView"), alloc], initWithFrame: frame];
                let _: () = msg_send![&*inner, setWantsLayer: true];
                let _: () = msg_send![&*inner, setAutoresizingMask: 2_usize | 16_usize];
                let _: () = msg_send![&*view, setContentView: &*inner];
                view
            });
            let frost: Retained<AnyObject> = msg_send![
                msg_send![class(c"NSVisualEffectView"), alloc],
                initWithFrame: frame
            ];
            let _: () = msg_send![&*frost, setMaterial: 13_isize];
            let _: () = msg_send![&*frost, setBlendingMode: 0_isize];
            let _: () = msg_send![&*frost, setState: 1_isize];
            let _: () = msg_send![&*frost, setWantsLayer: true];
            let layer: Retained<AnyObject> = msg_send![&*frost, layer];
            let _: () = msg_send![&*layer, setMasksToBounds: true];
            let fill: Retained<AnyObject> =
                msg_send![msg_send![class(c"NSBox"), alloc], initWithFrame: frame];
            let _: () = msg_send![&*fill, setBoxType: 4_usize];
            let _: () = msg_send![&*fill, setTitlePosition: 0_usize];
            for view in glass.iter().chain([&frost, &fill]) {
                let _: () = msg_send![&**view, setAutoresizingMask: 2_usize | 16_usize];
                let _: () = msg_send![root, addSubview: &**view];
            }
            Self { glass, frost, fill }
        }
    }

    pub(super) fn shape(&self, width: f64, height: f64, corner: f64, line: f64, edge: &AnyObject) {
        let frame = rect(0.0, 0.0, width, height);
        // SAFETY: NSView, NSBox, NSGlassEffectView and CALayer's documented setters.
        unsafe {
            if let Some(view) = &self.glass {
                let _: () = msg_send![&**view, setFrame: frame];
                let _: () = msg_send![&**view, setCornerRadius: corner];
            }
            let _: () = msg_send![&*self.frost, setFrame: frame];
            let layer: Retained<AnyObject> = msg_send![&*self.frost, layer];
            let _: () = msg_send![&*layer, setCornerRadius: corner];
            let _: () = msg_send![&*self.fill, setFrame: frame];
            let _: () = msg_send![&*self.fill, setCornerRadius: corner];
            let _: () = msg_send![&*self.fill, setBorderWidth: line];
            let _: () = msg_send![&*self.fill, setBorderColor: edge];
        }
    }

    fn wear(&self, dress: Dress) {
        let glass = self.glass.as_ref().filter(|_| dress.kind == Kind::Glass);
        // SAFETY: NSView, NSBox, NSGlassEffectView and NSColor's documented setters.
        unsafe {
            let fill: Retained<AnyObject> =
                msg_send![&*color(dress.fill), colorWithAlphaComponent: dress.alpha];
            if let Some(view) = &self.glass {
                let _: () = msg_send![&**view, setHidden: glass.is_none()];
            }
            if let Some(view) = glass {
                let _: () = msg_send![&**view, setTintColor: &*fill];
            }
            let frosted = glass.is_none() && dress.kind != Kind::Plain;
            let _: () = msg_send![&*self.frost, setHidden: !frosted];
            let _: () = msg_send![&*self.fill, setHidden: glass.is_some()];
            let _: () = msg_send![&*self.fill, setFillColor: &*fill];
        }
    }
}

impl Controller {
    pub(super) fn dress(&self) {
        let state = self.ivars().borrow();
        if let Some(views) = &state.views {
            views.ground.wear(state.dress);
        }
    }
}
