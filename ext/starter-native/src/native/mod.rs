//! The platform views behind the components: the names their `native`
//! elements use, and on each Apple platform the factories that make them
//! (the crate's only `unsafe` code).

/// The iOS view that hides the scroll views' own edge effects
/// ([`crate::PlainEdges`]).
pub const PLAIN_EDGES: &str = "starter.plain-edges";

/// The UIKit or AppKit button ([`crate::NativeButton`]).
pub const NATIVE_BUTTON: &str = "starter.native-button";
/// The UIKit or AppKit switch ([`crate::NativeSwitch`]).
pub const NATIVE_SWITCH: &str = "starter.native-switch";
/// The UIKit or AppKit segmented control ([`crate::NativeSegmented`]).
pub const NATIVE_SEGMENTED: &str = "starter.native-segmented";

/// The slider ([`crate::NativeSlider`]).
pub const KIT_SLIDER: &str = "starter.kit-slider";
/// The checkbox ([`crate::NativeCheckbox`]).
pub const KIT_CHECKBOX: &str = "starter.kit-checkbox";
/// The radio group ([`crate::NativeRadioGroup`]).
pub const KIT_RADIO: &str = "starter.kit-radio";
/// The pop-up button or menu ([`crate::NativePopup`]).
pub const KIT_POPUP: &str = "starter.kit-popup";
/// The stepper ([`crate::NativeStepper`]).
pub const KIT_STEPPER: &str = "starter.kit-stepper";
/// The progress bar ([`crate::NativeProgress`]).
pub const KIT_PROGRESS: &str = "starter.kit-progress";
/// The spinner ([`crate::NativeSpinner`]).
pub const KIT_SPINNER: &str = "starter.kit-spinner";
/// The date picker ([`crate::NativeDatePicker`]).
pub const KIT_DATE: &str = "starter.kit-date";
/// The colour well ([`crate::NativeColorWell`]).
pub const KIT_COLOR: &str = "starter.kit-color";
/// The text field ([`crate::NativeTextField`]).
pub const KIT_TEXT: &str = "starter.kit-text";
/// The search field ([`crate::NativeSearchField`]).
pub const KIT_SEARCH: &str = "starter.kit-search";
/// The tab view ([`crate::NativeTabs`]).
pub const KIT_TABS: &str = "starter.kit-tabs";
/// The Liquid Glass button ([`crate::NativeGlassButton`], [`crate::NativeIconButton`]).
pub const KIT_GLASS_BUTTON: &str = "starter.kit-glass-button";
/// The Liquid Glass bar of symbol buttons ([`crate::NativeGlassBar`]).
pub const KIT_GLASS_BAR: &str = "starter.kit-glass-bar";
/// The visual effect view ([`crate::NativeMaterial`]).
pub const KIT_MATERIAL: &str = "starter.kit-material";

/// The macOS command bar's bridge ([`crate::CommandBar`]).
pub const COMMAND_BAR: &str = "starter.command-bar";
/// The macOS notch floater's bridge ([`crate::NotchFloater`]).
pub const NOTCH: &str = "starter.notch";
/// The macOS menu bar chart's bridge ([`crate::MenuBarChart`]).
pub const MENUBAR_CHART: &str = "starter.menubar-chart";

#[cfg(target_os = "android")]
pub mod android;
#[cfg(target_os = "ios")]
pub mod ios;
#[cfg(target_os = "linux")]
pub mod linux;
#[cfg(target_os = "macos")]
pub mod macos;
#[cfg(any(target_os = "ios", target_os = "macos", target_os = "android"))]
pub(super) mod props;
#[cfg(any(target_os = "ios", target_os = "android"))]
pub mod typeface;

/// The system readers' platform code, per target.
pub mod sys;
