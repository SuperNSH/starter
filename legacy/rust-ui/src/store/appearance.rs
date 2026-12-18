use nsh_core::platform::Os;
use nsh_core::prelude::*;
use serde_json::Value;

use super::config;
use super::undo::{self, Change};
use crate::services::analytics;

pub fn toggle() {
    let was_dark = untracked(dark);
    undo::record("Theme change", Change::Dark(was_dark));
    set_dark(!was_dark);
    analytics::track(
        "theme_change",
        serde_json::json!({ "theme": if was_dark { "light" } else { "dark" } }),
    );
}

pub fn set_dark(on: bool) {
    set_color_scheme(if on {
        Appearance::Dark
    } else {
        Appearance::Light
    });
    let mut app_config = config::load();
    let theme = if on { "dark" } else { "light" };
    if app_config.theme != theme {
        app_config.theme = theme.to_owned();
        if let Err(error) = config::save(&app_config) {
            super::errors::report_error(error);
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug, Default)]
pub enum InterfaceStyle {
    #[default]
    Classic,
    Glass,
}

impl InterfaceStyle {
    fn key(self) -> &'static str {
        match self {
            Self::Classic => "classic",
            Self::Glass => "glass",
        }
    }

    fn of(key: &str) -> Option<Self> {
        match key {
            "classic" => Some(Self::Classic),
            "glass" => Some(Self::Glass),
            _ => None,
        }
    }
}

const HIGH_CONTRAST: &str = "high-contrast";

#[derive(Clone, Copy, PartialEq, Default)]
struct CurrentStyle(InterfaceStyle);

pub fn interface_style() -> InterfaceStyle {
    global::<CurrentStyle>().get().0
}

pub fn glass_on() -> bool {
    interface_style() == InterfaceStyle::Glass && offers_glass()
}

pub fn offers_glass() -> bool {
    palette() != HIGH_CONTRAST && os() != Os::Linux
}

pub fn apply_style(style: InterfaceStyle) {
    global::<CurrentStyle>().set(CurrentStyle(style));
    let mut app_config = config::load();
    if app_config.interface_style != style.key() {
        app_config.interface_style = style.key().to_owned();
        if let Err(error) = config::save(&app_config) {
            super::errors::report_error(error);
        }
    }
}

pub fn set_interface_style(style: InterfaceStyle) {
    let before = untracked(interface_style);
    if style != before {
        undo::record("Interface style change", Change::InterfaceStyle(before));
        analytics::track(
            "interface_style_change",
            serde_json::json!({ "style": style.key() }),
        );
    }
    apply_style(style);
}

pub struct Palette {
    pub key: &'static str,
    pub name: &'static str,
    file: Option<&'static str>,
}

macro_rules! palettes {
    ($( $key:literal => $name:literal ),* $(,)?) => {
                        pub const PALETTES: &[Palette] = &[
            Palette { key: "default", name: "Default", file: None },
            $( Palette {
                key: $key,
                name: $name,
                file: Some(include_str!(concat!("../../themes/presets/", $key, ".json"))),
            }, )*
        ];
    };
}

palettes! {
    "adventure" => "Adventure",
    "alduin" => "Alduin",
    "asciinema" => "Asciinema",
    "ayu" => "Ayu",
    "catppuccin" => "Catppuccin",
    "crush" => "Crush",
    "everforest" => "Everforest",
    "fahrenheit" => "Fahrenheit",
    "flexoki" => "Flexoki",
    "gruvbox" => "Gruvbox",
    "harper" => "Harper",
    "high-contrast" => "High contrast",
    "hybrid" => "Hybrid",
    "jellybeans" => "Jellybeans",
    "kibble" => "Kibble",
    "macos-classic" => "macOS Classic",
    "matrix" => "Matrix",
    "mellifluous" => "Mellifluous",
    "molokai" => "Molokai",
    "nex" => "Nex",
    "solarized" => "Solarized",
    "spaceduck" => "Spaceduck",
    "tokyonight" => "Tokyo Night",
    "twilight" => "Twilight",
}

const BASE: &str = include_str!("../../themes/theme.json");

#[derive(Clone, PartialEq)]
struct CurrentPalette(&'static str);

impl Default for CurrentPalette {
    fn default() -> Self {
        Self("default")
    }
}

pub fn palette() -> &'static str {
    global::<CurrentPalette>().get().0
}

pub fn palette_of(key: &str) -> Option<&'static Palette> {
    PALETTES.iter().find(|p| p.key == key)
}

pub fn modes(palette: &Palette) -> (bool, bool) {
    match palette.file {
        None => (true, true),
        Some(file) => {
            let doc: Value = serde_json::from_str(file).unwrap_or_default();
            let has = |mode: &str| doc["cssVars"].get(mode).is_some();
            (has("light"), has("dark"))
        }
    }
}

pub fn theme_json(palette: &Palette) -> String {
    let mut base: Value = serde_json::from_str(BASE).expect("themes/theme.json is JSON");
    if let Some(file) = palette.file {
        let over: Value = serde_json::from_str(file).expect("a palette file is JSON");
        merge(&mut base, &over);
    }
    base.to_string()
}

fn merge(into: &mut Value, over: &Value) {
    match (into, over) {
        (Value::Object(into), Value::Object(over)) => {
            for (key, value) in over {
                merge(into.entry(key.clone()).or_insert(Value::Null), value);
            }
        }
        (into, over) => *into = over.clone(),
    }
}

pub fn set_palette(key: &str) {
    let Some(palette) = palette_of(key) else {
        return;
    };
    let before = untracked(self::palette);
    if before != palette.key {
        undo::record("Palette change", Change::Palette(before));
        analytics::track(
            "palette_change",
            serde_json::json!({ "palette": palette.key }),
        );
    }
    apply_key(palette.key);
}

pub fn apply_key(key: &str) {
    let Some(palette) = palette_of(key) else {
        return;
    };
    apply(palette);
    let mut app_config = config::load();
    if app_config.palette != palette.key {
        app_config.palette = palette.key.to_owned();
        if let Err(error) = config::save(&app_config) {
            super::errors::report_error(error);
        }
    }
}

pub fn restore() {
    let stored = config::peek();
    match stored.theme.as_str() {
        "dark" => set_color_scheme(Appearance::Dark),
        "light" => set_color_scheme(Appearance::Light),
        _ => {}
    }
    let saved = stored.palette;
    if let Some(palette) = palette_of(&saved).filter(|p| p.key != "default") {
        apply(palette);
    }
    let style = InterfaceStyle::of(&stored.interface_style).unwrap_or(if os() == Os::MacOs {
        InterfaceStyle::Glass
    } else {
        InterfaceStyle::Classic
    });
    global::<CurrentStyle>().set(CurrentStyle(style));
}

fn apply(palette: &'static Palette) {
    match nsh_base::tokens_of(Some(&theme_json(palette))) {
        Ok(tokens) => set_tokens(tokens),
        Err(why) => log::warn!("palette {}: {why}", palette.key),
    }
    match modes(palette) {
        (true, false) => set_color_scheme(Appearance::Light),
        (false, true) => set_color_scheme(Appearance::Dark),
        _ => {}
    }
    global::<CurrentPalette>().set(CurrentPalette(palette.key));
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_palette_reads_as_a_theme_and_keeps_the_app_tokens() {
        assert_eq!(PALETTES.len(), 25);
        for palette in PALETTES {
            let json = theme_json(palette);
            let theme = nsh_base::Theme::from_json(&json).expect(palette.key);
            assert!(theme.color("success").is_some(), "{}", palette.key);
            assert!(theme.color("chart-5").is_some(), "{}", palette.key);
            let (light, dark) = modes(palette);
            assert!(light || dark, "{}", palette.key);
        }
    }

    #[test]
    fn a_palette_overrides_the_base_where_it_sets_a_token() {
        let gruvbox = palette_of("gruvbox").unwrap();
        let merged: Value = serde_json::from_str(&theme_json(gruvbox)).unwrap();
        assert_eq!(merged["cssVars"]["light"]["background"], "#fbf1c7");
        assert!(merged["cssVars"]["theme"]["font-sans"].is_string());
    }

    #[test]
    fn the_nex_palette_keeps_its_text_readable_on_its_fills() {
        let nex = nsh_base::Theme::from_json(&theme_json(palette_of("nex").unwrap())).unwrap();
        let pairs = |fill: &str, text: &str| {
            let fill = nex.color(fill).unwrap();
            let text = nex.color(text).unwrap();
            [(fill.light, text.light), (fill.dark, text.dark)]
        };
        for modes in [
            pairs("destructive", "destructive-foreground"),
            pairs("success", "success-foreground"),
            pairs("warning", "warning-foreground"),
            pairs("info", "info-foreground"),
            pairs("accent", "accent-foreground"),
            pairs("primary", "primary-foreground"),
            pairs("sidebar-primary", "sidebar-primary-foreground"),
        ] {
            for (fill, text) in modes {
                assert!(fill.contrast_ratio(text) >= 4.5, "{fill:?} on {text:?}");
            }
        }
        for name in ["background", "card"] {
            let surface = nex.color(name).unwrap();
            let muted = nex.muted_foreground;
            assert!(
                surface.light.contrast_ratio(muted.light) >= 4.5,
                "light {name}"
            );
            assert!(
                surface.dark.contrast_ratio(muted.dark) >= 4.5,
                "dark {name}"
            );
        }
        let (accent, popover) = (nex.accent, nex.popover);
        assert!(accent.light.contrast_ratio(popover.light) >= 1.15);
        assert!(accent.dark.contrast_ratio(popover.dark) >= 1.15);
    }
}
