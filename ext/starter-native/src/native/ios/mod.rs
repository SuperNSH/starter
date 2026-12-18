//! The UIKit views behind the components on iOS.

mod controls;
mod kit;
pub(super) mod objc;
mod soft_edges;

use nsh_platform_ios::Components;

/// Registers every view the iOS components use.
pub fn register(components: &Components) {
    soft_edges::register(components);
    controls::register(components);
    kit::register(components);
}
