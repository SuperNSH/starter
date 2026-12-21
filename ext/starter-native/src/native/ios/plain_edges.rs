//! The UIKit view behind `PlainEdges`.

use std::rc::Rc;

use nsh_core::JsonValue;
use nsh_platform_ios::{ComponentContext, Components, NativeComponent};
use objc2::{
    MainThreadMarker, MainThreadOnly, Message, define_class, msg_send,
    rc::Retained,
    runtime::{AnyObject, NSObjectProtocol},
    sel,
};
use objc2_ui_kit::UIView;

use crate::native::PLAIN_EDGES;

define_class!(
    // SAFETY: UIView has no subclassing requirements beyond calling
    // `super`; the method only walks the view hierarchy on the main
    // thread.
    #[unsafe(super(UIView))]
    #[thread_kind = MainThreadOnly]
    #[name = "NshStarterPlainEdges"]
    struct PlainEdgesView;

    impl PlainEdgesView {
        #[unsafe(method(didMoveToWindow))]
        fn did_move_to_window(&self) {
            // SAFETY: UIView's own method, on super.
            let _: () = unsafe { msg_send![super(self), didMoveToWindow] };
            if let Some(window) = self.window() {
                hide_edge_effects(&window);
            }
        }
    }
);

fn hide_edge_effects(view: &UIView) {
    let mut stack = vec![view.retain()];
    while let Some(view) = stack.pop() {
        if view.respondsToSelector(sel!(topEdgeEffect)) {
            for getter in [sel!(topEdgeEffect), sel!(bottomEdgeEffect)] {
                // SAFETY: UIScrollView's iOS 26 edge effect getters.
                let effect: Option<Retained<AnyObject>> =
                    unsafe { msg_send![&*view, performSelector: getter] };
                if let Some(effect) = effect {
                    // SAFETY: UIScrollEdgeEffect's `hidden` setter.
                    let _: () = unsafe { msg_send![&*effect, setHidden: true] };
                }
            }
        }
        stack.extend(view.subviews().iter());
    }
}

struct PlainEdges {
    view: Retained<UIView>,
}

impl NativeComponent for PlainEdges {
    fn view(&self) -> &UIView {
        &self.view
    }

    fn set_prop(&mut self, _name: &str, _value: Option<&JsonValue>) {}
}

pub(super) fn register(components: &Components) {
    components.register(
        PLAIN_EDGES,
        Rc::new(|_context: ComponentContext| -> Box<dyn NativeComponent> {
            let mtm = MainThreadMarker::new().expect("components are made on the main thread");
            // SAFETY: UIView's designated initializer.
            let view: Retained<PlainEdgesView> =
                unsafe { msg_send![PlainEdgesView::alloc(mtm), init] };
            view.setUserInteractionEnabled(false);
            Box::new(PlainEdges {
                view: Retained::into_super(view),
            })
        }),
    );
}
