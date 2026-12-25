//! The app's typeface on UIKit: the fonts of the controls, and the labels
//! of the system tab bar.

use objc2::{
    msg_send,
    rc::Retained,
    runtime::{AnyClass, AnyObject},
    sel,
};
use objc2_ui_kit::{NSFontAttributeName, NSForegroundColorAttributeName};

use super::objc::{BODY_POINTS, class, color, ns_string};
use crate::native::typeface;

/// `UIControlStateNormal` and `UIControlStateSelected`.
const STATES: [usize; 2] = [0, SELECTED];
const SELECTED: usize = 1 << 2;

pub(super) const REGULAR: f64 = 400.0;
pub(super) const MEDIUM: f64 = 500.0;

/// `UIFontWeight` for a CSS weight.
fn trait_weight(css: f64) -> f64 {
    if css >= 600.0 {
        0.3
    } else if css >= 500.0 {
        0.23
    } else {
        0.0
    }
}

fn dictionary(keys: &[*const AnyObject], values: &[*const AnyObject]) -> Retained<AnyObject> {
    assert_eq!(keys.len(), values.len());
    // SAFETY: NSDictionary's documented factory, over two arrays of
    // `keys.len()` live objects.
    unsafe {
        msg_send![
            class(c"NSDictionary"),
            dictionaryWithObjects: values.as_ptr(),
            forKeys: keys.as_ptr(),
            count: keys.len()
        ]
    }
}

fn number(value: f64) -> Retained<AnyObject> {
    // SAFETY: NSNumber's documented factory.
    unsafe { msg_send![class(c"NSNumber"), numberWithDouble: value] }
}

/// `family` at `size` and CSS `weight`, or the system font when the family
/// is not registered.
fn font(family: &str, size: f64, weight: f64) -> Retained<AnyObject> {
    let weight = trait_weight(weight);
    let name = ns_string(family);
    // why: these are UIKit's values of the descriptor's family, traits and weight-trait keys.
    let family_key = ns_string("NSFontFamilyAttribute");
    let traits_key = ns_string("NSCTFontTraitsAttribute");
    let weight_key = ns_string("NSCTFontWeightTrait");
    let value = number(weight);
    let traits = dictionary(
        &[Retained::as_ptr(&weight_key)],
        &[Retained::as_ptr(&value)],
    );
    let attributes = dictionary(
        &[Retained::as_ptr(&family_key), Retained::as_ptr(&traits_key)],
        &[Retained::as_ptr(&name), Retained::as_ptr(&traits)],
    );
    // SAFETY: UIFontDescriptor's and UIFont's documented factories and
    // `familyName`; NSString's `isEqualToString:`.
    unsafe {
        let descriptor: Retained<AnyObject> = msg_send![
            class(c"UIFontDescriptor"),
            fontDescriptorWithFontAttributes: &*attributes
        ];
        let font: Retained<AnyObject> =
            msg_send![class(c"UIFont"), fontWithDescriptor: &*descriptor, size: size];
        let found: Retained<AnyObject> = msg_send![&*font, familyName];
        let same: bool = msg_send![&*found, isEqualToString: &*name];
        if same {
            font
        } else {
            msg_send![class(c"UIFont"), systemFontOfSize: size, weight: weight]
        }
    }
}

/// The font a native control draws its text in, at CSS `weight`.
pub(super) fn control_font(weight: f64) -> Retained<AnyObject> {
    match typeface::control() {
        Some((family, size)) => font(&family, size, weight),
        // SAFETY: UIFont's documented factory.
        None => unsafe {
            msg_send![
                class(c"UIFont"),
                systemFontOfSize: BODY_POINTS,
                weight: trait_weight(weight)
            ]
        },
    }
}

/// Text attributes with `font`, and `colour` when there is one.
pub(super) fn text_attributes(font: &AnyObject, colour: Option<&AnyObject>) -> Retained<AnyObject> {
    // SAFETY: UIKit's constant attribute keys.
    let (font_key, colour_key) = unsafe {
        (
            NSFontAttributeName as *const _ as *const AnyObject,
            NSForegroundColorAttributeName as *const _ as *const AnyObject,
        )
    };
    match colour {
        Some(colour) => dictionary(&[font_key, colour_key], &[font, colour]),
        None => dictionary(&[font_key], &[font]),
    }
}

/// Gives a `UISegmentedControl` the control font, the same weight selected
/// or not.
pub(super) fn style_segments(control: &AnyObject) {
    let attributes = text_attributes(&control_font(MEDIUM), None);
    for state in STATES {
        // SAFETY: the documented setter of the segmented control.
        let _: () =
            unsafe { msg_send![control, setTitleTextAttributes: &*attributes, forState: state] };
    }
}

/// Draws every system tab bar's labels in `family` at `size` and CSS
/// `weight`, in `colour` whether selected or not, on the bars already shown
/// and on those made later. Call on the main thread.
pub(crate) fn tab_labels(family: &str, size: f64, weight: f64, colour: Option<[f64; 3]>) {
    // why: UITabBarAppearance is iOS 13; an older system keeps its own labels.
    let Some(appearances) = AnyClass::get(c"UITabBarAppearance") else {
        return;
    };
    let colour = colour.map(color);
    let attributes = text_attributes(&font(family, size, weight), colour.as_deref());
    // SAFETY: the documented UIKit API of UITabBarAppearance, its item
    // appearances and the UIAppearance proxies of UITabBar and UITabBarItem.
    unsafe {
        let appearance: Retained<AnyObject> = msg_send![msg_send![appearances, alloc], init];
        // why: a default background covers the Liquid Glass of iOS 26; before it, that default is the bar's own blur.
        if AnyClass::get(c"UIGlassEffect").is_some() {
            let _: () = msg_send![&*appearance, configureWithTransparentBackground];
        }
        let layouts: [Retained<AnyObject>; 3] = [
            msg_send![&*appearance, stackedLayoutAppearance],
            msg_send![&*appearance, inlineLayoutAppearance],
            msg_send![&*appearance, compactInlineLayoutAppearance],
        ];
        for layout in &layouts {
            let normal: Retained<AnyObject> = msg_send![&**layout, normal];
            let selected: Retained<AnyObject> = msg_send![&**layout, selected];
            for state in [&normal, &selected] {
                let _: () = msg_send![&**state, setTitleTextAttributes: &*attributes];
            }
            if let Some(colour) = &colour {
                let _: () = msg_send![&*normal, setIconColor: &**colour];
            }
        }
        let bars: Retained<AnyObject> = msg_send![class(c"UITabBar"), appearance];
        // why: an appearance proxy forwards its setters without implementing them, and objc2 refuses a direct send.
        let _: *mut AnyObject = msg_send![
            &*bars,
            performSelector: sel!(setStandardAppearance:),
            withObject: &*appearance
        ];
        restyle_shown_bars(&appearance);
    }
}

/// A UIAppearance proxy reaches only views that join a window afterwards.
unsafe fn restyle_shown_bars(appearance: &AnyObject) {
    // SAFETY: UIApplication's scenes, a window scene's windows and NSArray's
    // documented accessors, on the main thread as the caller promises.
    unsafe {
        let application: Retained<AnyObject> =
            msg_send![class(c"UIApplication"), sharedApplication];
        let scenes: Retained<AnyObject> = msg_send![&*application, connectedScenes];
        let scenes: Retained<AnyObject> = msg_send![&*scenes, allObjects];
        let count: usize = msg_send![&*scenes, count];
        for at in 0..count {
            let scene: Retained<AnyObject> = msg_send![&*scenes, objectAtIndex: at];
            let windowed: bool = msg_send![&*scene, respondsToSelector: sel!(windows)];
            if !windowed {
                continue;
            }
            let windows: Retained<AnyObject> = msg_send![&*scene, windows];
            restyle_each(&windows, appearance);
        }
    }
}

unsafe fn restyle_each(views: &AnyObject, appearance: &AnyObject) {
    // SAFETY: `views` is an NSArray of UIViews, as the caller promises.
    unsafe {
        let count: usize = msg_send![views, count];
        for at in 0..count {
            let view: Retained<AnyObject> = msg_send![views, objectAtIndex: at];
            let bar: bool = msg_send![&*view, isKindOfClass: class(c"UITabBar")];
            if bar {
                let _: () = msg_send![&*view, setStandardAppearance: appearance];
            } else {
                let children: Retained<AnyObject> = msg_send![&*view, subviews];
                restyle_each(&children, appearance);
            }
        }
    }
}
