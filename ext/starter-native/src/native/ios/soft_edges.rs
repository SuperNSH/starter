//! The UIKit view behind `SoftEdges`: a 1-point view that softens the
//! scroll views' edge effect, restyles the navigation bar's titles and
//! opens the large title, or follows the bottom edge.

use std::rc::Rc;

use nsh_core::JsonValue;
use nsh_platform_ios::{ComponentContext, Components, NativeComponent};
use objc2::{
    MainThreadMarker, MainThreadOnly, Message, define_class, msg_send,
    rc::Retained,
    runtime::{AnyClass, AnyObject, NSObjectProtocol},
    sel,
};
use objc2_core_foundation::CGPoint;
use objc2_ui_kit::{UIScrollView, UIView};

use super::objc::ns_string;
use crate::native::SOFT_EDGES;

define_class!(
    // SAFETY: UIView has no subclassing requirements beyond calling
    // `super`; the methods only walk the view hierarchy on the main
    // thread.
    #[unsafe(super(UIView))]
    #[thread_kind = MainThreadOnly]
    #[name = "NshStarterSoftEdges"]
    struct SoftEdgesView;

    impl SoftEdgesView {
        #[unsafe(method(didMoveToWindow))]
        fn did_move_to_window(&self) {
            // SAFETY: UIView's own method, on super.
            let _: () = unsafe { msg_send![super(self), didMoveToWindow] };
            if let Some(window) = self.window() {
                soften(&window);
                // SAFETY: NSObject's documented delayed perform, of a
                // method this class defines.
                let _: () = unsafe {
                    msg_send![self, performSelector: sel!(restAtTop), withObject: std::ptr::null::<AnyObject>(), afterDelay: 0.0_f64]
                };
            }
        }

        #[unsafe(method(restAtTop))]
        fn rest_at_top(&self) {
            if self.tag() != BOTTOM && self.window().is_some() {
                self.style_titles();
                self.open_large_title();
            }
        }

        #[unsafe(method(traitCollectionDidChange:))]
        fn trait_collection_did_change(&self, previous: Option<&AnyObject>) {
            // SAFETY: UIView's own method, on super; then NSObject's
            // delayed perform, as above.
            unsafe {
                let _: () = msg_send![super(self), traitCollectionDidChange: previous];
                let _: () = msg_send![self, performSelector: sel!(restyleTitles), withObject: std::ptr::null::<AnyObject>(), afterDelay: 0.0_f64];
            }
        }

        #[unsafe(method(restyleTitles))]
        fn restyle_titles(&self) {
            if self.tag() != BOTTOM && self.window().is_some() {
                self.style_titles();
            }
        }

        #[unsafe(method(layoutSubviews))]
        fn layout_subviews(&self) {
            // SAFETY: UIView's own method, on super.
            let _: () = unsafe { msg_send![super(self), layoutSubviews] };
            if self.tag() == BOTTOM && self.window().is_some() && self.interactions().is_empty() {
                self.follow_bottom_edge();
            }
        }
    }
);

thread_local! {
    static TITLE_FONT: std::cell::RefCell<Option<String>> = const { std::cell::RefCell::new(None) };
}

fn font(family: &str, size: f64, weight: f64) -> Option<Retained<AnyObject>> {
    let (descriptors, fonts, numbers, dictionaries) = (
        AnyClass::get(c"UIFontDescriptor")?,
        AnyClass::get(c"UIFont")?,
        AnyClass::get(c"NSNumber")?,
        AnyClass::get(c"NSMutableDictionary")?,
    );
    // SAFETY: the documented factories of NSNumber, NSMutableDictionary,
    // UIFontDescriptor and UIFont, with dictionary values of their kinds.
    unsafe {
        let weight: Retained<AnyObject> = msg_send![numbers, numberWithDouble: weight];
        let traits: Retained<AnyObject> = msg_send![dictionaries, dictionary];
        let _: () =
            msg_send![&*traits, setObject: &*weight, forKey: &*ns_string("NSCTFontWeightTrait")];
        let attrs: Retained<AnyObject> = msg_send![dictionaries, dictionary];
        let _: () = msg_send![&*attrs, setObject: &*ns_string(family), forKey: &*ns_string("NSFontFamilyAttribute")];
        let _: () =
            msg_send![&*attrs, setObject: &*traits, forKey: &*ns_string("NSCTFontTraitsAttribute")];
        let descriptor: Retained<AnyObject> =
            msg_send![descriptors, fontDescriptorWithFontAttributes: &*attrs];
        msg_send![fonts, fontWithDescriptor: &*descriptor, size: size]
    }
}

const BOTTOM: isize = 1;

impl SoftEdgesView {
    /// Puts the navigation bar's titles in the font the component passed.
    fn style_titles(&self) {
        let Some(family) = TITLE_FONT.with(|font| font.borrow().clone()) else {
            return;
        };
        let Some(controller_class) = AnyClass::get(c"UIViewController") else {
            return;
        };
        // SAFETY: UIResponder's `nextResponder` and NSObject's
        // `isKindOfClass:`, then UINavigationItem's appearance setters.
        unsafe {
            let mut responder: Option<Retained<AnyObject>> = msg_send![self, nextResponder];
            let controller = loop {
                let Some(next) = responder else { return };
                let is_controller: bool = msg_send![&*next, isKindOfClass: controller_class];
                if is_controller {
                    break next;
                }
                responder = msg_send![&*next, nextResponder];
            };
            let item: Retained<AnyObject> = msg_send![&*controller, navigationItem];
            let title = font(&family, 17.0, 0.3);
            let large = font(&family, 34.0, 0.4);
            let pairs = [
                (sel!(standardAppearance), sel!(setStandardAppearance:)),
                (sel!(scrollEdgeAppearance), sel!(setScrollEdgeAppearance:)),
                (sel!(compactAppearance), sel!(setCompactAppearance:)),
            ];
            for (get, set) in pairs {
                let appearance: Option<Retained<AnyObject>> =
                    msg_send![&*item, performSelector: get];
                let Some(appearance) = appearance else {
                    continue;
                };
                let copy: Retained<AnyObject> = msg_send![&*appearance, copy];
                for (attrs_get, attrs_set, font) in [
                    (
                        sel!(titleTextAttributes),
                        sel!(setTitleTextAttributes:),
                        &title,
                    ),
                    (
                        sel!(largeTitleTextAttributes),
                        sel!(setLargeTitleTextAttributes:),
                        &large,
                    ),
                ] {
                    let Some(font) = font else { continue };
                    let attrs: Retained<AnyObject> = msg_send![&*copy, performSelector: attrs_get];
                    let attrs: Retained<AnyObject> = msg_send![&*attrs, mutableCopy];
                    let _: () =
                        msg_send![&*attrs, setObject: &**font, forKey: &*ns_string("NSFont")];
                    let _: Option<Retained<AnyObject>> =
                        msg_send![&*copy, performSelector: attrs_set, withObject: &*attrs];
                }
                let _: Option<Retained<AnyObject>> =
                    msg_send![&*item, performSelector: set, withObject: &*copy];
            }
        }
    }

    /// Scrolls the page to its top so the large title opens.
    fn open_large_title(&self) {
        let Some(scroll) = self.page_scroll_view() else {
            return;
        };
        let Ok(scroll) = scroll.downcast::<UIScrollView>() else {
            return;
        };
        if let Some(window) = self.window() {
            size_navigation_bars(&window);
        }
        let offset = scroll.contentOffset();
        let top = -scroll.adjustedContentInset().top;
        if !scroll.isDragging() && !scroll.isTracking() && offset.y <= 0.0 && offset.y > top {
            scroll.setContentOffset(CGPoint {
                x: offset.x,
                y: top,
            });
        }
    }

    /// The page's own scroll view: the nearest ancestor with one that
    /// has a top edge effect.
    fn page_scroll_view(&self) -> Option<Retained<UIView>> {
        let mut ancestor = self.superview();
        loop {
            let view = ancestor?;
            if let Some(scroll) = first_scroll_view(&view) {
                return Some(scroll);
            }
            ancestor = view.superview();
        }
    }

    /// Adds the iOS 26 scroll edge element interaction for the bottom.
    fn follow_bottom_edge(&self) {
        let Some(class) = AnyClass::get(c"UIScrollEdgeElementContainerInteraction") else {
            return;
        };
        let Some(scroll) = self.page_scroll_view() else {
            return;
        };
        // SAFETY: the interaction's designated initializer, then its
        // `scrollView` and `edge` setters and UIView's `addInteraction:`.
        unsafe {
            let interaction: Retained<AnyObject> = msg_send![msg_send![class, alloc], init];
            let _: () = msg_send![&*interaction, setScrollView: &*scroll];
            let _: () = msg_send![&*interaction, setEdge: 4_usize];
            let _: () = msg_send![self, addInteraction: &*interaction];
        }
    }
}

/// The first view under `view` (it included, breadth first) with a top
/// edge effect.
fn first_scroll_view(view: &UIView) -> Option<Retained<UIView>> {
    let mut queue = std::collections::VecDeque::from([view.retain()]);
    while let Some(view) = queue.pop_front() {
        if view.respondsToSelector(sel!(topEdgeEffect)) {
            return Some(view);
        }
        queue.extend(view.subviews().iter());
    }
    None
}

fn size_navigation_bars(view: &UIView) {
    let mut stack = vec![view.retain()];
    while let Some(view) = stack.pop() {
        if view.respondsToSelector(sel!(prefersLargeTitles)) {
            view.sizeToFit();
            continue;
        }
        stack.extend(view.subviews().iter());
    }
}

/// Puts every scroll view's edge effect in the system's soft style.
fn soften(view: &UIView) {
    let Some(styles) = AnyClass::get(c"UIScrollEdgeEffectStyle") else {
        return;
    };
    // SAFETY: the documented class property, answering a style object.
    let soft: Option<Retained<AnyObject>> = unsafe { msg_send![styles, softStyle] };
    let Some(soft) = soft else { return };
    let mut stack = vec![view.retain()];
    while let Some(view) = stack.pop() {
        if view.respondsToSelector(sel!(topEdgeEffect)) {
            for getter in [sel!(topEdgeEffect), sel!(bottomEdgeEffect)] {
                // SAFETY: UIScrollView's iOS 26 edge effect getters
                let effect: Option<Retained<AnyObject>> =
                    unsafe { msg_send![&*view, performSelector: getter] };
                if let Some(effect) = effect {
                    // SAFETY: the effect's `style` setter, given a style.
                    let _: () = unsafe { msg_send![&*effect, setStyle: &*soft] };
                }
            }
        }
        stack.extend(view.subviews().iter());
    }
}

struct SoftEdges {
    view: Retained<UIView>,
}

impl NativeComponent for SoftEdges {
    fn view(&self) -> &UIView {
        &self.view
    }

    fn set_prop(&mut self, name: &str, value: Option<&JsonValue>) {
        if name == "font" {
            let family = value
                .and_then(JsonValue::as_str)
                .filter(|f| !f.is_empty())
                .map(str::to_owned);
            TITLE_FONT.with(|font| *font.borrow_mut() = family);
        }
        if name == "edge" {
            let bottom = value.and_then(JsonValue::as_str) == Some("bottom");
            self.view.setTag(if bottom { BOTTOM } else { 0 });
        }
    }
}

pub(super) fn register(components: &Components) {
    components.register(
        SOFT_EDGES,
        Rc::new(|_context: ComponentContext| -> Box<dyn NativeComponent> {
            let mtm = MainThreadMarker::new().expect("components are made on the main thread");
            // SAFETY: UIView's designated initializer.
            let view: Retained<SoftEdgesView> =
                unsafe { msg_send![SoftEdgesView::alloc(mtm), init] };
            view.setUserInteractionEnabled(false);
            Box::new(SoftEdges {
                view: Retained::into_super(view),
            })
        }),
    );
}
