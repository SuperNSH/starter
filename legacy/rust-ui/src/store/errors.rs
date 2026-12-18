use nsh_core::element::Signal;
use nsh_core::prelude::*;

use crate::error::AppError;
use crate::store::event_bus;

pub const ERROR_QUEUE_MAX: usize = 5;

#[derive(Clone, Default, PartialEq)]
pub struct ErrorQueue(pub Vec<AppError>);

fn queue() -> Signal<ErrorQueue> {
    global::<ErrorQueue>()
}

pub fn report_error(error: impl Into<AppError>) {
    let error = error.into();
    crate::services::logging::log_error(&format!("{error}"));
    crate::services::monitoring::record_error(&error);
    event_bus::publish(
        event_bus::TOPIC_APP_ERROR,
        format!("{} ({})", error.message, error.code),
    );
    queue().update(|queue| {
        queue.0.push(error);
        if queue.0.len() > ERROR_QUEUE_MAX {
            queue.0.remove(0);
        }
    });
}

pub fn dismiss_error(id: u64) {
    queue().update(|queue| queue.0.retain(|error| error.id != id));
}

pub fn clear_errors() {
    queue().update(|queue| queue.0.clear());
}

pub fn errors() -> Signal<ErrorQueue> {
    queue()
}
