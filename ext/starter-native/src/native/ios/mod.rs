//! The UIKit views behind the components on iOS.

mod controls;
mod kit;
pub(super) mod objc;
mod plain_edges;
pub mod typography;

use nsh_platform_ios::Components;

/// Registers every view the iOS components use.
pub fn register(components: &Components) {
    plain_edges::register(components);
    controls::register(components);
    kit::register(components);
}
