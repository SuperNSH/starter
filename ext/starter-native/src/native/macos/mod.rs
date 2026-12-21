//! The AppKit views behind the components on macOS.

mod command_bar;
mod controls;
mod cpu;
mod kit;
mod menubar_chart;
mod notch;
mod objc;
mod switch;

use nsh_platform_macos::Components;

/// Registers every view the macOS components use.
pub fn register(components: &Components) {
    controls::register(components);
    kit::register(components);
    command_bar::register(components);
    notch::register(components);
    menubar_chart::register(components);
}
