//! The Focus state (iOS and macOS): whether the app may read it, and
//! whether a Focus is on.

#[cfg(target_os = "macos")]
use nsh_platform_macos::objc2::{rc::Retained, runtime::AnyClass};
#[cfg(target_os = "ios")]
use objc2::{rc::Retained, runtime::AnyClass};
use objc2_intents::{INFocusStatusAuthorizationStatus as Status, INFocusStatusCenter};

use crate::system::FocusAccess;

fn center() -> Option<Retained<INFocusStatusCenter>> {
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
        // SAFETY: the handler may be nil; the page reads the answer back.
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
