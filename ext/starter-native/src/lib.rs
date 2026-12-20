//! The nsh-starter showcase's native side, imported from `starter-native`:
//! UIKit and AppKit controls as components, the system readers as a module
//! with a live source, the crash hook, and what TSX asks before mounting
//! any of them.

mod access;
mod command_bar;
mod controls;
mod crash;
mod json;
mod kit;
mod menubar_chart;
mod native;
mod notch;
mod platform;
mod shaders;
mod soft_edges;
mod system;

use nsh_core::prelude::*;

pub use command_bar::{CommandBar, CommandItem, HOTKEY_LABEL};
pub use controls::{NativeButton, NativeButtonStyle, NativeSegmented, NativeSwitch};
pub use crash::{Crash, CrashReport};
pub use kit::{
    DatePickerStyle, MaterialStyle, NativeCheckbox, NativeColorWell, NativeDatePicker,
    NativeGlassBar, NativeGlassButton, NativeIconButton, NativeMaterial, NativePopup,
    NativeProgress, NativeRadioGroup, NativeSearchField, NativeSlider, NativeSpinner,
    NativeStepper, NativeTabs, NativeTextField,
};
pub use menubar_chart::MenuBarChart;
pub use notch::NotchFloater;
pub use platform::Native;
pub use shaders::{ShaderFault, Shaders};
pub use soft_edges::{SoftEdge, SoftEdges};
pub use system::{
    Battery, Bluetooth, FocusAccess, Paired, Reading, Sample, System, SystemValue, Volume,
};

/// What the nshm exports to TSX.
#[native_module("starter-native")]
fn native(registry: &mut Registry) {
    registry
        .register::<SoftEdges>()
        .register::<NativeButton>()
        .register::<NativeSwitch>()
        .register::<NativeSegmented>()
        .register::<NativeSlider>()
        .register::<NativeCheckbox>()
        .register::<NativeRadioGroup>()
        .register::<NativePopup>()
        .register::<NativeStepper>()
        .register::<NativeProgress>()
        .register::<NativeSpinner>()
        .register::<NativeDatePicker>()
        .register::<NativeColorWell>()
        .register::<NativeTextField>()
        .register::<NativeSearchField>()
        .register::<NativeTabs>()
        .register::<NativeGlassButton>()
        .register::<NativeIconButton>()
        .register::<NativeGlassBar>()
        .register::<NativeMaterial>()
        .register::<CommandBar>()
        .register::<NotchFloater>()
        .register::<MenuBarChart>()
        .module::<platform::Native>()
        .module::<System>()
        .module::<Crash>()
        .module::<Shaders>();
}

/// The UIKit views behind the components on iOS.
#[native_components(ios)]
fn ios_components(components: &nsh_platform_ios::Components) {
    native::ios::register(components);
}

/// The android.widget views behind the components on Android.
#[native_components(android)]
fn android_components(components: &nsh::Components) {
    native::android::register(components);
}

/// The AppKit views behind the components on macOS.
#[native_components(macos)]
fn macos_components(components: &nsh_platform_macos::Components) {
    native::macos::register(components);
}

#[cfg(test)]
mod tests {
    use nsh_core::element::{Registry, declarations};

    use super::*;

    /// The exports TS sees, in the order of their declarations.
    fn declarations_of(registry: &Registry) -> String {
        declarations(registry, &[])
    }

    #[test]
    fn every_export_has_a_doc_comment() {
        let missing = registry().undocumented();
        assert!(missing.is_empty(), "undocumented: {missing:?}");
    }

    #[test]
    fn the_components_are_declared_with_their_props_and_events() {
        let d = declarations_of(&registry());
        for (name, props) in [
            (
                "SoftEdges",
                &[
                    "font?: string | null;",
                    "edge?: SoftEdge;",
                    "height?: number;",
                ][..],
            ),
            (
                "NativeIconButton",
                &["symbol: string;", "text: string;", "onPress?: () => void;"][..],
            ),
            ("NativeMaterial", &["material: MaterialStyle;"][..]),
            (
                "NativeCheckbox",
                &["title: string;", "on: boolean;", "tint?: string | null;"][..],
            ),
            ("NativeSpinner", &["tint?: string | null;"][..]),
            (
                "NativeRadioGroup",
                &["items: (string)[];", "tint?: string | null;"][..],
            ),
            (
                "NativeButton",
                &[
                    "title: string;",
                    "variant?: NativeButtonStyle;",
                    "symbol?: string | null;",
                    "tint?: string | null;",
                ][..],
            ),
            (
                "NativeSwitch",
                &[
                    "on: boolean;",
                    "onChange?: (event: { on: boolean }) => void;",
                ][..],
            ),
            (
                "CommandBar",
                &[
                    "items: (CommandItem)[];",
                    "open: number;",
                    "onRun?: (event: { id: string }) => void;",
                ][..],
            ),
            ("NotchFloater", &["shown: boolean;"][..]),
            ("MenuBarChart", &["shown: boolean;"][..]),
        ] {
            let header = format!("export interface {name}Props extends");
            let rest = d
                .split(&header)
                .nth(1)
                .unwrap_or_else(|| panic!("no `{header}` in\n{d}"));
            let body = format!("{header}{}", rest.split("\n}").next().unwrap_or_default());
            for prop in props {
                assert!(body.contains(prop), "{name} lacks `{prop}`:\n{body}");
            }
        }
        // No component takes a `style` of its own: the host's stays free.
        for name in [
            "NativeButton",
            "NativeDatePicker",
            "NativeMaterial",
            "NativeTextField",
        ] {
            let line = format!("export interface {name}Props extends ComponentHostProps {{");
            assert!(d.contains(&line), "no `{line}` in\n{d}");
        }
        assert!(
            !d.contains("Omit<ComponentHostProps,"),
            "a component shadows the host's props:\n{d}"
        );
        assert!(
            d.contains(
                "export declare const CommandBar: ((props: CommandBarProps) => JSX.Element);"
            ),
            "{d}"
        );
        for line in [
            "export type NativeButtonStyle = \"filled\" | \"tinted\" | \"gray\" | \"plain\" | \"glass\";",
            "export type MaterialStyle = \"titlebar\" | \"sidebar\" | \"window\" | \"underPage\";",
            "export type SoftEdge = \"top\" | \"bottom\";",
            "export type DatePickerStyle = \"compact\" | \"calendar\";",
        ] {
            assert!(d.contains(line), "no `{line}` in\n{d}");
        }
        let item = d
            .split("export interface CommandItem {")
            .nth(1)
            .and_then(|rest| rest.split('}').next())
            .unwrap_or_default();
        for field in [
            "id: string;",
            "title: string;",
            "group: string;",
            "symbol: string;",
            "shortcut: string;",
            "front: boolean;",
        ] {
            assert!(item.contains(field), "CommandItem lacks `{field}`:\n{item}");
        }
    }

    #[test]
    fn the_modules_are_declared_with_sync_readers_and_live_sources() {
        let d = declarations_of(&registry());
        for line in [
            "export interface SystemModule {",
            "platform(): string | null;",
            "read(): Reading;",
            "setVolume(level: number): void;",
            "setMuted(muted: boolean): void;",
            "setBrightness(level: number): void;",
            "setWifi(on: boolean): void;",
            "whyNot(value: SystemValue): string;",
            "privateApi(value: SystemValue): string | null;",
            "bluetooth(): Bluetooth;",
            "focusAccess(): FocusAccess;",
            "askFocus(): void;",
            "focused(): boolean | null;",
            "metricsWhyNot(): string;",
            "watch(listener: (reading: Reading) => void): () => void;",
            "watchMetrics(listener: (sample: Sample) => void): () => void;",
            "readonly METRICS_SUPPORTED: boolean;",
            "readonly BLUETOOTH_PROMPTS: boolean;",
            "export interface NativeModule {",
            "onMacOs(): boolean;",
            "onIos(): boolean;",
            "commandBarAvailable(): boolean;",
            "notchAvailable(): boolean;",
            "menubarChartAvailable(): boolean;",
            "notchShown(): boolean;",
            "menubarChartShown(): boolean;",
            "readonly COMMAND_BAR_HOTKEY: string;",
            "export interface CrashModule {",
            "install(dataDir: string | null, appVersion: string): void;",
            "setPhase(phase: string): void;",
            "triggerTestPanic(): void;",
            "report(message: string, location: string, backtrace: string, thread: string, appVersion: string): CrashReport;",
            "write(report: CrashReport, dataDir: string): void;",
            "pending(dataDir: string): (CrashReport)[];",
            "delete(dataDir: string, id: string): void;",
        ] {
            assert!(d.contains(line), "no `{line}` in\n{d}");
        }
        // The readers answer at once: nothing in the modules returns a promise.
        assert!(!d.contains("Promise"), "{d}");
    }

    #[test]
    fn the_reading_types_keep_their_fields() {
        let d = declarations_of(&registry());
        let interface = |name: &str| {
            d.split(&format!("export interface {name} {{"))
                .nth(1)
                .and_then(|rest| rest.split('}').next())
                .unwrap_or_else(|| panic!("no interface {name}\n{d}"))
                .to_owned()
        };
        for field in [
            "battery?: Battery | null;",
            "volume?: Volume | null;",
            "brightness?: number | null;",
            "wifi?: boolean | null;",
            "lowPower?: boolean | null;",
        ] {
            assert!(interface("Reading").contains(field), "{field}");
        }
        for field in [
            "id: string;",
            "app_version: string;",
            "timestamp: string;",
            "arch: string;",
        ] {
            assert!(interface("CrashReport").contains(field), "{field}");
        }
        assert!(
            d.contains("export type FocusAccess = \"notAsked\" | \"allowed\" | \"denied\" | \"restricted\" | \"missing\";"),
            "{d}"
        );
        assert!(
            d.contains("export type SystemValue = \"battery\" | \"volume\" | \"brightness\" | \"wifi\" | \"lowPower\";"),
            "{d}"
        );
    }
}
