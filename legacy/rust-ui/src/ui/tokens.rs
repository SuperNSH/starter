use nsh_base::theme;
use nsh_core::prelude::*;

fn token(name: &'static str, fallback: AdaptiveColor) -> AdaptiveColor {
    theme().color(name).unwrap_or(fallback)
}

pub fn destructive_foreground() -> AdaptiveColor {
    token("destructive-foreground", theme().background)
}

pub fn success() -> AdaptiveColor {
    token("success", theme().foreground)
}

pub fn success_foreground() -> AdaptiveColor {
    token("success-foreground", theme().background)
}

pub fn warning() -> AdaptiveColor {
    token("warning", theme().foreground)
}

pub fn warning_foreground() -> AdaptiveColor {
    token("warning-foreground", theme().background)
}

pub fn info() -> AdaptiveColor {
    token("info", theme().foreground)
}

pub fn info_foreground() -> AdaptiveColor {
    token("info-foreground", theme().background)
}

pub fn up() -> AdaptiveColor {
    token("up", theme().foreground)
}

pub fn down() -> AdaptiveColor {
    token("down", theme().foreground)
}

pub fn backdrop() -> AdaptiveColor {
    token("backdrop", theme().foreground)
}

pub fn pane_edge() -> AdaptiveColor {
    token("pane-edge", theme().border)
}

pub fn glass_hover() -> AdaptiveColor {
    token("glass-hover", theme().accent)
}

pub fn glass_selected() -> AdaptiveColor {
    token("glass-selected", theme().accent)
}

pub fn glass_selected_edge() -> AdaptiveColor {
    token("glass-selected-edge", theme().border)
}

pub fn glass_selected_tint() -> AdaptiveColor {
    token("glass-selected-tint", theme().foreground.opacity(0.1))
}

#[cfg(test)]
mod tests {
    #[test]
    fn every_custom_token_is_declared() {
        let file = include_str!("../../themes/theme.json");
        let theme: serde_json::Value = serde_json::from_str(file).unwrap();
        let mut declared = serde_json::Map::new();
        for group in ["theme", "light", "dark"] {
            if let Some(vars) = theme["cssVars"][group].as_object() {
                declared.extend(vars.clone());
            }
        }
        for name in [
            "destructive-foreground",
            "success",
            "success-foreground",
            "warning",
            "warning-foreground",
            "info",
            "info-foreground",
            "up",
            "down",
            "backdrop",
            "pane-edge",
            "glass-hover",
            "glass-selected",
            "glass-selected-edge",
            "glass-selected-tint",
        ] {
            assert!(
                declared.contains_key(name),
                "token `{name}` is missing from themes/theme.json"
            );
        }
    }
}
