//! The OTLP/HTTP JSON encoding of telemetry records: one `resourceLogs`
//! document per batch, as an OpenTelemetry Collector's `/v1/logs` takes it.

use serde_json::{Value, json};

/// One record waiting for export.
#[derive(Clone, Debug, PartialEq)]
pub struct Record {
    /// `INFO` for events and breadcrumbs, `ERROR` for errors.
    pub severity: &'static str,
    /// The event's name or the error's message.
    pub body: String,
    /// Flat attributes, a JSON object.
    pub attributes: Value,
    /// When it happened, in Unix milliseconds on the engine's clock.
    pub at_ms: f64,
}

/// The collector's logs path under `endpoint` (`http://host:4318`).
pub fn logs_url(endpoint: &str) -> String {
    format!("{}/v1/logs", endpoint.trim_end_matches('/'))
}

/// `records` as one OTLP `ExportLogsServiceRequest`, in the JSON mapping.
pub fn encode(records: &[Record], service: &str, version: &str) -> String {
    let logs: Vec<Value> = records
        .iter()
        .map(|record| {
            json!({
                // OTLP's JSON mapping carries 64-bit integers as strings.
                "timeUnixNano": format!("{}", (record.at_ms.max(0.0) as u64) * 1_000_000),
                "severityText": record.severity,
                "severityNumber": if record.severity == "ERROR" { 17 } else { 9 },
                "body": { "stringValue": record.body },
                "attributes": attributes(&record.attributes),
            })
        })
        .collect();
    json!({
        "resourceLogs": [{
            "resource": { "attributes": [
                { "key": "service.name", "value": { "stringValue": service } },
                { "key": "service.version", "value": { "stringValue": version } },
            ]},
            "scopeLogs": [{ "scope": { "name": service }, "logRecords": logs }],
        }]
    })
    .to_string()
}

/// A JSON object's fields as OTLP key-values; non-strings keep their JSON text.
fn attributes(object: &Value) -> Vec<Value> {
    object
        .as_object()
        .map(|fields| {
            fields
                .iter()
                .map(|(key, value)| {
                    let text = value
                        .as_str()
                        .map_or_else(|| value.to_string(), str::to_owned);
                    json!({ "key": key, "value": { "stringValue": text } })
                })
                .collect()
        })
        .unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    // Break seen: `encode` wrote `timeUnixNano` in milliseconds — failed on the nanosecond string.
    #[test]
    fn encodes_a_batch_as_otlp_logs() {
        let record = Record {
            severity: "INFO",
            body: "page_open".into(),
            attributes: json!({ "page": "settings", "depth": 1 }),
            at_ms: 2.0,
        };
        let doc: Value = serde_json::from_str(&encode(&[record], "app", "1.0")).unwrap();
        let log = &doc["resourceLogs"][0]["scopeLogs"][0]["logRecords"][0];
        assert_eq!(log["timeUnixNano"], "2000000");
        assert_eq!(log["body"]["stringValue"], "page_open");
        assert_eq!(log["attributes"][0]["key"], "depth");
        assert_eq!(log["attributes"][0]["value"]["stringValue"], "1");
        assert_eq!(
            doc["resourceLogs"][0]["resource"]["attributes"][0]["value"]["stringValue"],
            "app"
        );
        assert_eq!(logs_url("http://c:4318/"), "http://c:4318/v1/logs");
    }
}
