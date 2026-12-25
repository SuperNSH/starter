//! The props the kit's controls take from their components, as each
//! platform's view reads them.

use nsh_core::JsonValue;

use crate::native::{
    KIT_CHECKBOX, KIT_COLOR, KIT_DATE, KIT_GLASS_BAR, KIT_GLASS_BUTTON, KIT_MATERIAL, KIT_POPUP,
    KIT_PROGRESS, KIT_RADIO, KIT_SEARCH, KIT_SLIDER, KIT_SPINNER, KIT_STEPPER, KIT_TABS, KIT_TEXT,
};

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(super) enum Kind {
    Slider,
    Checkbox,
    Radio,
    Popup,
    Stepper,
    Progress,
    Spinner,
    Date,
    Color,
    Text,
    Search,
    Tabs,
    GlassButton,
    GlassBar,
    Material,
}

/// Every kit component's native name with the view that serves it.
pub(super) const KINDS: [(&str, Kind); 15] = [
    (KIT_SLIDER, Kind::Slider),
    (KIT_CHECKBOX, Kind::Checkbox),
    (KIT_RADIO, Kind::Radio),
    (KIT_POPUP, Kind::Popup),
    (KIT_STEPPER, Kind::Stepper),
    (KIT_PROGRESS, Kind::Progress),
    (KIT_SPINNER, Kind::Spinner),
    (KIT_DATE, Kind::Date),
    (KIT_COLOR, Kind::Color),
    (KIT_TEXT, Kind::Text),
    (KIT_SEARCH, Kind::Search),
    (KIT_TABS, Kind::Tabs),
    (KIT_GLASS_BUTTON, Kind::GlassButton),
    (KIT_GLASS_BAR, Kind::GlassBar),
    (KIT_MATERIAL, Kind::Material),
];

#[derive(Default)]
pub(super) struct Props {
    pub(super) title: String,
    pub(super) items: Vec<String>,
    pub(super) bodies: Vec<String>,
    pub(super) value: f64,
    pub(super) min: f64,
    pub(super) max: f64,
    pub(super) step: f64,
    pub(super) selected: isize,
    pub(super) on: bool,
    pub(super) vertical: bool,
    pub(super) text: String,
    pub(super) placeholder: String,
    pub(super) style: String,
    pub(super) symbol: String,
    pub(super) tint: Option<[f64; 3]>,
    pub(super) color: Option<[f64; 3]>,
    pub(super) has_date: bool,
    pub(super) hour_cycle: String,
}

/// The locale identifier `current` with its hour cycle set to `cycle`
/// (`"h12"` or `"h23"`), as ICU's `hours` keyword.
#[cfg(any(test, target_os = "ios", target_os = "macos"))]
pub(super) fn with_hour_cycle(current: &str, cycle: &str) -> String {
    let base = current.split('@').next().unwrap_or_default();
    format!("{base}@hours={cycle}")
}

pub(super) fn rgb(value: Option<&JsonValue>) -> Option<[f64; 3]> {
    let list = value?.as_array()?;
    Some([
        list.first()?.as_f64()?,
        list.get(1)?.as_f64()?,
        list.get(2)?.as_f64()?,
    ])
}

pub(super) fn strings(value: Option<&JsonValue>) -> Vec<String> {
    value
        .and_then(JsonValue::as_array)
        .map(|items| {
            items
                .iter()
                .filter_map(|i| i.as_str().map(str::to_owned))
                .collect()
        })
        .unwrap_or_default()
}

impl Props {
    pub(super) fn new() -> Self {
        Props {
            max: 1.0,
            step: 1.0,
            selected: -1,
            ..Props::default()
        }
    }

    /// Takes prop `name`'s `value` (`None`: removed); false for a prop this
    /// kind does not know.
    pub(super) fn take(&mut self, name: &str, value: Option<&JsonValue>) -> bool {
        let text = || {
            value
                .and_then(JsonValue::as_str)
                .unwrap_or_default()
                .to_owned()
        };
        let num = || value.and_then(JsonValue::as_f64);
        match name {
            "title" => self.title = text(),
            "text" => self.text = text(),
            "placeholder" => self.placeholder = text(),
            "style" => self.style = text(),
            "symbol" => self.symbol = text(),
            "hourCycle" => self.hour_cycle = text(),
            "items" => self.items = strings(value),
            "bodies" => self.bodies = strings(value),
            "value" => {
                self.has_date = num().is_some();
                self.value = num().unwrap_or_default();
            }
            "min" => self.min = num().unwrap_or_default(),
            "max" => self.max = num().unwrap_or(1.0),
            "step" => self.step = num().unwrap_or(1.0),
            "selected" => {
                self.selected = value
                    .and_then(JsonValue::as_f64)
                    .filter(|at| at.is_finite() && *at >= 0.0)
                    .map_or(-1, |at| at as isize)
            }
            "on" => self.on = value.and_then(JsonValue::as_bool).unwrap_or_default(),
            "vertical" => self.vertical = value.and_then(JsonValue::as_bool).unwrap_or_default(),
            "tint" => self.tint = rgb(value),
            "color" => self.color = rgb(value),
            _ => return false,
        }
        true
    }
}

#[cfg(test)]
mod tests {
    use serde_json::json;

    use super::*;

    #[test]
    fn props_start_at_their_defaults_and_take_what_the_components_send() {
        let mut props = Props::new();
        assert_eq!((props.max, props.step, props.selected), (1.0, 1.0, -1));
        assert!(!props.take("nope", Some(&json!(1))), "an unknown prop");
        assert!(props.take("title", Some(&json!("Hi"))));
        assert!(props.take("value", None), "a removed prop resets it");
        assert_eq!(props.title, "Hi");
        assert_eq!(props.value, 0.0);
        assert!(!props.has_date);
        assert_eq!(with_hour_cycle("en_GB", "h12"), "en_GB@hours=h12");
        assert_eq!(
            with_hour_cycle("zh_CN@calendar=chinese", "h23"),
            "zh_CN@hours=h23"
        );
        assert!(props.take("value", Some(&json!(12.5))));
        assert!(props.has_date);
        assert!(props.take("items", Some(&json!(["a", 1, "b"]))));
        assert_eq!(props.items, ["a", "b"]);
        assert!(props.take("vertical", Some(&json!(true))));
        assert!(props.vertical);
        assert!(props.take("tint", Some(&json!([0.5, 0.25, 1.0]))));
        assert_eq!(props.tint, Some([0.5, 0.25, 1.0]));
        assert!(props.take("tint", Some(&json!([0.5]))));
        assert_eq!(props.tint, None);
        assert!(props.take("selected", Some(&json!(3))));
        assert_eq!(props.selected, 3);
        assert!(props.take("selected", Some(&json!(1.0))));
        assert_eq!(props.selected, 1, "JS sends every number as a float");
        assert!(props.take("selected", Some(&json!("x"))));
        assert_eq!(props.selected, -1);
    }

    #[test]
    fn every_kind_has_one_name_and_every_name_one_kind() {
        let mut names: Vec<_> = KINDS.iter().map(|(name, _)| *name).collect();
        names.sort_unstable();
        let unique = names.clone();
        names.dedup();
        assert_eq!(names, unique, "a name serves two kinds");
        assert!(
            KINDS
                .iter()
                .all(|(name, _)| name.starts_with("starter.kit-"))
        );
    }
}
