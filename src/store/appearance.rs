//! The app's appearance: light or dark, and the color palette. NSH's own
//! `dark()` is the reactive read and follows the system; this is the one
//! place that overrides it. A palette is a theme file laid over
//! `themes/theme.json` and set while the app runs (`set_tokens`).

use nsh_core::prelude::*;
use serde_json::Value;

use super::config;
use super::undo::{self, Change};
use crate::services::analytics;

/// Flips the appearance between light and dark, as an undoable step.
pub fn toggle() {
    let was_dark = untracked(dark);
    undo::record("Theme change", Change::Dark(was_dark));
    set_dark(!was_dark);
    analytics::track(
        "theme_change",
        serde_json::json!({ "theme": if was_dark { "light" } else { "dark" } }),
    );
}

/// Draws the app dark or light and saves the choice (undo's way back;
/// records nothing).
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

/// One palette the app offers: its stored key, its name, and its theme file
/// (`None`: the app's own theme alone).
pub struct Palette {
    pub key: &'static str,
    pub name: &'static str,
    file: Option<&'static str>,
}

macro_rules! palettes {
    ($( $key:literal => $name:literal ),* $(,)?) => {
        /// Every palette, the app's own first. The files come from
        /// gpui-starter's themes through `tools/themes/convert.py`.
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
    "solarized" => "Solarized",
    "spaceduck" => "Spaceduck",
    "tokyonight" => "Tokyo Night",
    "twilight" => "Twilight",
}

/// The app's own theme file, the base every palette is laid over.
const BASE: &str = include_str!("../../themes/theme.json");

/// The palette the app is drawn with, by key.
#[derive(Clone, PartialEq)]
struct CurrentPalette(&'static str);

impl Default for CurrentPalette {
    fn default() -> Self {
        Self("default")
    }
}

/// The key of the palette the app is drawn with. Tracked.
pub fn palette() -> &'static str {
    global::<CurrentPalette>().get().0
}

/// The palette under `key`, if the app offers one.
pub fn palette_of(key: &str) -> Option<&'static Palette> {
    PALETTES.iter().find(|p| p.key == key)
}

/// Whether the palette has a light and a dark side, or only one.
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

/// The theme file the palette draws with: `BASE` with its sections laid
/// over, key by key, so the app's own tokens (`success`, `up`, fonts) stay.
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

/// Draws the app with the palette under `key` and saves the choice, as an
/// undoable step. A palette with one side only switches the appearance to
/// that side.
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

/// Draws and saves the palette under `key` (undo's way back; records
/// nothing).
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

/// Applies the saved light or dark choice and palette, once at launch.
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
        assert_eq!(PALETTES.len(), 24);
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
        // The base's own font stays: a palette sets colors only.
        assert!(merged["cssVars"]["theme"]["font-sans"].is_string());
    }
}
