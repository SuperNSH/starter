//! A structured `AppError` rendered whole (its code, message, context
//! and the chain of causes under it), and a simulated offline state.

use nsh_base::theme;
use nsh_core::prelude::*;
use rust_i18n::t;

use super::log::Log;
use crate::error::AppError;
use crate::store::{errors, locale};
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with},
    controls::switch_row_with,
    text,
};

/// A failure and what caused it (`AppError::caused_by`), as its chain,
/// outermost first.
pub fn export_failure() -> Vec<AppError> {
    let error = AppError::new("report.export", "Could not export the November report")
        .detail("while writing report-2026-11.csv")
        .caused_by(
            AppError::new("storage", "The app's storage is full")
                .detail("needed 2.4 MB, 0.3 MB free")
                .caused_by(AppError::new("io", "No space left on device").detail("os error 28")),
        );
    error.chain().cloned().collect()
}

/// The chain as one line for the banner's detail: `a ← b ← c`.
pub fn cause_line(chain: &[AppError]) -> String {
    chain
        .iter()
        .skip(1)
        .map(|e| format!("{}: {}", e.code, e.message))
        .collect::<Vec<_>>()
        .join(" ← ")
}

/// The chain drawn, and a Raise that sends its head to the banner.
pub fn structured(log: Log) -> impl IntoElement {
    let chain = export_failure();
    let head = chain[0].clone();
    let causes = cause_line(&chain);
    view()
        .gap_3()
        .child(
            view()
                .test_id("errors-chain")
                .gap_2()
                .p_3()
                .rounded_md()
                .bg(move || theme().muted)
                .children(
                    chain
                        .into_iter()
                        .enumerate()
                        .map(|(depth, error)| link(depth, error)),
                ),
        )
        .child(view().flex_row().child(button_with(
            locale::text("errors.structured.raise"),
            ButtonVariant::Outline,
            ButtonSize::Medium,
            false,
            Some("Raise the export error"),
            move || {
                errors::report_error(head.clone().detail(causes.clone()));
                log.record(head.code.clone(), head.message.clone(), "Banner");
            },
        )))
}

/// One error of the chain, indented by its depth.
pub(super) fn link(depth: usize, error: AppError) -> impl IntoElement {
    view()
        .pl(px(depth as f32 * 16.0))
        .gap_0p5()
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap_2()
                .child(text::muted(locale::text(if depth == 0 {
                    "errors.chain.error"
                } else {
                    "errors.chain.caused_by"
                })))
                .child(text::code(error.code.clone())),
        )
        .child(text::body(error.message.clone()))
        .children(error.detail.map(|detail| {
            text::muted(move || {
                locale::app_locale();
                t!("errors.chain.context", detail = detail.clone()).to_string()
            })
        }))
}

/// What the last Sync now did.
#[derive(Clone, PartialEq)]
enum SyncState {
    Ready,
    Held,
    Synced(String),
}

/// The offline switch, and an action that needs the network.
pub fn offline(offline: Signal<bool>, log: Log) -> impl IntoElement {
    let status = signal(SyncState::Ready);
    let sync = move || {
        if offline.get_untracked() {
            status.set(SyncState::Held);
            log.record(
                "network.offline",
                "Sync attempted while offline",
                "Offline banner",
            );
        } else {
            status.set(SyncState::Synced(crate::services::time::format_time(
                crate::services::time::now_ms(),
            )));
        }
    };
    view()
        .gap_3()
        .child(switch_row_with(
            locale::text("errors.offline.simulate"),
            offline,
            move |next| offline.set(next),
            "Simulate offline",
        ))
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .items_center()
                .gap_3()
                .child(button_with(
                    locale::text("errors.offline.sync"),
                    ButtonVariant::Outline,
                    ButtonSize::Medium,
                    false,
                    None,
                    sync,
                ))
                .child(text::body(move || {
                    locale::app_locale();
                    match status.get() {
                        SyncState::Ready => t!("errors.offline.ready"),
                        SyncState::Held => t!("errors.offline.held"),
                        SyncState::Synced(at) => t!("errors.offline.synced", at = at),
                    }
                    .to_string()
                })),
        )
}

/// The banner at the page's top while offline.
pub fn offline_banner(offline: Signal<bool>) -> impl IntoElement {
    when(
        move || offline.get(),
        || {
            view()
                .test_id("errors-offline-banner")
                .role(AccessibilityRole::Alert)
                .flex_row()
                .items_center()
                .gap_2()
                .px_3()
                .py_2()
                .rounded_md()
                .border_1()
                .border_color(crate::ui::tokens::warning)
                .bg(move || theme().muted)
                .child(
                    text(locale::text("errors.offline.banner"))
                        .text_sm()
                        .text_color(move || theme().foreground),
                )
        },
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_cause_line_follows_the_chain_inward() {
        assert_eq!(
            cause_line(&export_failure()),
            "storage: The app's storage is full ← io: No space left on device"
        );
    }
}
