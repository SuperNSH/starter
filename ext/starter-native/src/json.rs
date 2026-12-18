//! The JSON shapes the platform views take as props and send as events.

use nsh_core::{Color, JsonValue};

use crate::SharedString;

/// A number a view takes: one JSON has no place for (NaN, infinite) is
/// null, which the views read as "none".
pub(crate) fn number(value: f64) -> JsonValue {
    serde_json::Number::from_f64(value).map_or(JsonValue::Null, JsonValue::Number)
}

/// A list of texts.
pub(crate) fn strings(items: &[SharedString]) -> JsonValue {
    JsonValue::from(items.iter().map(|s| s.to_string()).collect::<Vec<_>>())
}

/// A colour as the `[r, g, b]` the views take (each 0 to 1); none as null.
pub(crate) fn tint_json(color: Option<Color>) -> JsonValue {
    color.map_or(JsonValue::Null, |c| {
        let (r, g, b, _) = c.to_f64();
        JsonValue::from(vec![r, g, b])
    })
}

/// The `[r, g, b]` a view reports (each 0 to 1) as a colour.
pub(crate) fn color_json(rgb: &JsonValue) -> Option<Color> {
    let channel = |at: usize| Some((rgb.get(at)?.as_f64()? * 255.0).round() as u8);
    Some(Color::rgba(channel(0)?, channel(1)?, channel(2)?, 255))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tints_cross_as_unit_rgb_and_back() {
        let red = Color::rgba(255, 0, 0, 255);
        assert_eq!(tint_json(Some(red)), serde_json::json!([1.0, 0.0, 0.0]));
        assert_eq!(tint_json(None), serde_json::Value::Null);
        assert_eq!(
            color_json(&serde_json::json!([0.5, 0.25, 1.0])),
            Some(Color::rgba(128, 64, 255, 255))
        );
        assert_eq!(color_json(&serde_json::json!([0.5])), None);
        assert_eq!(color_json(&serde_json::json!("red")), None);
    }

    #[test]
    fn numbers_json_cannot_hold_are_null() {
        assert_eq!(number(2.5), serde_json::json!(2.5));
        assert_eq!(number(f64::NAN), serde_json::Value::Null);
        assert_eq!(number(f64::INFINITY), serde_json::Value::Null);
    }

    #[test]
    fn strings_cross_as_a_json_array() {
        let items = vec![SharedString::from("a"), SharedString::from("b".to_owned())];
        assert_eq!(strings(&items), serde_json::json!(["a", "b"]));
    }
}
