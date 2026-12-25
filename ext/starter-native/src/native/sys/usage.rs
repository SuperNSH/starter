//! The usage strings privacy-protected APIs need in the app's Info.plist:
//! TCC ends a process that touches such an API without its string.

use std::ffi::CStr;
use std::sync::atomic::{AtomicBool, Ordering};

#[cfg(target_os = "macos")]
use nsh_platform_macos::objc2::{
    msg_send,
    rc::{Retained, autoreleasepool},
    runtime::{AnyClass, AnyObject},
};
#[cfg(target_os = "ios")]
use objc2::{
    msg_send,
    rc::{Retained, autoreleasepool},
    runtime::{AnyClass, AnyObject},
};

/// An Info.plist usage key, warned about once when it is missing.
pub(super) struct Usage {
    key: &'static CStr,
    warned: AtomicBool,
}

/// What reading the Focus state needs (`INFocusStatusCenter`).
pub(super) static FOCUS: Usage = Usage::new(c"NSFocusStatusUsageDescription");

/// What reading Bluetooth needs (`IOBluetooth`).
#[cfg(target_os = "macos")]
pub(super) static BLUETOOTH: Usage = Usage::new(c"NSBluetoothAlwaysUsageDescription");

/// What turning speech into text needs (`SFSpeechRecognizer`).
pub(super) static SPEECH: Usage = Usage::new(c"NSSpeechRecognitionUsageDescription");

impl Usage {
    const fn new(key: &'static CStr) -> Self {
        Usage {
            key,
            warned: AtomicBool::new(false),
        }
    }

    /// The key, as the Info.plist names it.
    pub(super) fn key(&self) -> &'static str {
        self.key.to_str().unwrap_or_default()
    }

    /// Whether the app's Info.plist has the key, so the API may be touched.
    pub(super) fn granted(&self) -> bool {
        self.judge(in_info_plist(self.key))
    }

    /// `present`, after one warning the first time it is false.
    fn judge(&self, present: bool) -> bool {
        if !present && !self.warned.swap(true, Ordering::Relaxed) {
            log::warn!(
                "starter-native: the app's Info.plist has no {}; its reading stays unavailable",
                self.key()
            );
        }
        present
    }
}

/// Whether the main bundle's Info.plist has `key`.
fn in_info_plist(key: &CStr) -> bool {
    let Some(bundles) = AnyClass::get(c"NSBundle") else {
        return false;
    };
    let Some(strings) = AnyClass::get(c"NSString") else {
        return false;
    };
    autoreleasepool(|_| {
        // SAFETY: NSBundle's `mainBundle` and `objectForInfoDictionaryKey:`
        // and NSString's factory, with a NUL-terminated string.
        unsafe {
            let bundle: Option<Retained<AnyObject>> = msg_send![bundles, mainBundle];
            let Some(bundle) = bundle else {
                return false;
            };
            let key: Option<Retained<AnyObject>> =
                msg_send![strings, stringWithUTF8String: key.as_ptr()];
            let Some(key) = key else {
                return false;
            };
            let value: Option<Retained<AnyObject>> =
                msg_send![&*bundle, objectForInfoDictionaryKey: &*key];
            value.is_some()
        }
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_missing_key_is_refused_and_warned_about_once() {
        let usage = Usage::new(c"NSFocusStatusUsageDescription");
        assert!(!usage.judge(false));
        assert!(usage.warned.load(Ordering::Relaxed));
        assert!(!usage.judge(false), "still refused after the warning");
        assert!(usage.judge(true));
        assert_eq!(usage.key(), "NSFocusStatusUsageDescription");
    }

    #[test]
    fn a_test_binary_without_an_info_plist_has_no_usage_strings() {
        assert!(!FOCUS.granted());
        assert!(!in_info_plist(c"NSBluetoothAlwaysUsageDescription"));
    }
}
