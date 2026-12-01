//! macOS 12 and iOS 15: whether a Focus (do not disturb) is on, through
//! Intents' `INFocusStatusCenter`. Read only; asking for access raises the
//! system's prompt, so it runs only on the user's press.

#[cfg(target_os = "macos")]
use nsh_platform_macos::objc2::{rc::Retained, runtime::AnyClass};
#[cfg(target_os = "ios")]
use objc2::{rc::Retained, runtime::AnyClass};
use objc2_intents::{INFocusStatusAuthorizationStatus as Status, INFocusStatusCenter};

use super::FocusAccess;

fn center() -> Option<Retained<INFocusStatusCenter>> {
    // Older systems lack the class; asking it would abort.
    AnyClass::get(c"INFocusStatusCenter")?;
    // SAFETY: the shared center, a plain class property.
    Some(unsafe { INFocusStatusCenter::defaultCenter() })
}

pub(super) fn access() -> FocusAccess {
    let Some(center) = center() else {
        return FocusAccess::Missing;
    };
    // SAFETY: a plain property read; it never prompts.
    match unsafe { center.authorizationStatus() } {
        Status::Authorized => FocusAccess::Allowed,
        Status::Denied => FocusAccess::Denied,
        Status::Restricted => FocusAccess::Restricted,
        _ => FocusAccess::NotAsked,
    }
}

pub(super) fn ask() {
    if let Some(center) = center() {
        // SAFETY: the handler may be nil; the page reads the answer back
        // from `authorizationStatus` on its next tick.
        unsafe { center.requestAuthorizationWithCompletionHandler(None) };
    }
}

pub(super) fn focused() -> Option<bool> {
    if access() != FocusAccess::Allowed {
        return None;
    }
    // SAFETY: plain property reads, made only once access is granted.
    let on = unsafe { center()?.focusStatus().isFocused() }?;
    Some(on.as_bool())
}
