use std::sync::LazyLock;

use nsh_core::element::SharedString;
use serde_json::Value;

pub fn info() -> (SharedString, SharedString, SharedString) {
    static INFO: LazyLock<(SharedString, SharedString, SharedString)> = LazyLock::new(|| {
        let json: Value = serde_json::from_str(include_str!("../../nsh.json")).unwrap_or_default();
        let field = |key: &str| {
            json.get(key)
                .and_then(Value::as_str)
                .unwrap_or("?")
                .to_owned()
                .into()
        };
        (field("name"), field("id"), field("version"))
    });
    INFO.clone()
}
