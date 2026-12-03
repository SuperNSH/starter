use std::sync::{Arc, Mutex};

use serde_json::Value;

use crate::services::time;

#[derive(Clone, Debug, PartialEq)]
pub struct AnalyticsEvent {
    pub name: String,
    pub properties: Value,
    pub at_ms: f64,
}

pub trait Analytics: Send + Sync {
    fn track(&self, event: &str, properties: Value);

    fn events(&self) -> Vec<AnalyticsEvent>;

    fn clear(&self);
}

#[derive(Debug, Default)]
pub struct MemoryAnalytics {
    events: Mutex<Vec<AnalyticsEvent>>,
}

const MEMORY_MAX: usize = 500;

impl Analytics for MemoryAnalytics {
    fn track(&self, event: &str, properties: Value) {
        let tracked = AnalyticsEvent {
            name: event.to_owned(),
            properties,
            at_ms: time::now_ms(),
        };
        let mut events = self.events.lock().expect("analytics events");
        events.push(tracked);
        if events.len() > MEMORY_MAX {
            events.remove(0);
        }
    }

    fn events(&self) -> Vec<AnalyticsEvent> {
        self.events.lock().expect("analytics events").clone()
    }

    fn clear(&self) {
        self.events.lock().expect("analytics events").clear();
    }
}

pub fn sink() -> Arc<dyn Analytics> {
    static SINK: std::sync::LazyLock<Arc<dyn Analytics>> =
        std::sync::LazyLock::new(|| Arc::new(MemoryAnalytics::default()));
    SINK.clone()
}

pub fn track(event: &str, properties: Value) {
    if crate::services::telemetry::admit("INFO", event, properties.clone()) {
        sink().track(event, properties);
    }
}
