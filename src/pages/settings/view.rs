//! The settings page's layout: one card per setting.

use nsh_core::prelude::*;

use crate::routes::Route;
use crate::services::telemetry::TelemetryMode;
use crate::store::{appearance, config, errors, locale, nav, session, telemetry};
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with, choice_button},
    field, layout, select, text,
};

/// The settings page.
pub fn settings_page() -> impl IntoElement {
    layout::page_scroll(0.0).test_id("settings-scroll").child(
        layout::page_body()
            .child(text::page_intro(
                locale::text("settings.title"),
                locale::text("settings.summary"),
            ))
            .child(account_card())
            .child(name_card())
            .child(language_card())
            .child(appearance_card())
            .child(telemetry_card()),
    )
}

/// A titled card.
fn card(title: &'static str) -> View {
    layout::card().child(text::section_title(locale::text(title)))
}

/// Who is signed in: Sign in opens its page; signed in, the name and
/// Sign out.
fn account_card() -> impl IntoElement {
    card("settings.account.title").child(
        when(
            || session::user().is_some(),
            || {
                view()
                    .gap_2()
                    .child(text::body(move || {
                        session::user()
                            .map(|user| user.display_name)
                            .unwrap_or_default()
                    }))
                    .child(view().flex_row().child(button_with(
                        locale::text("settings.account.sign_out"),
                        ButtonVariant::Outline,
                        ButtonSize::Medium,
                        false,
                        None,
                        session::sign_out,
                    )))
                    .into_element()
            },
        )
        .otherwise(|| {
            view()
                .gap_2()
                .child(text::muted(locale::text("settings.account.signed_out")))
                .child(view().flex_row().child(button_with(
                    locale::text("settings.account.sign_in"),
                    ButtonVariant::Primary,
                    ButtonSize::Medium,
                    false,
                    None,
                    || nav::push(Route::SignIn),
                )))
                .into_element()
        }),
    )
}

/// The name the app calls the user, saved on the button.
fn name_card() -> impl IntoElement {
    let name = signal(config::load().display_name);
    let saved = signal(false);
    let save = move || {
        let mut app_config = config::load();
        app_config.display_name = name.get_untracked().trim().to_owned();
        match config::save(&app_config) {
            Ok(()) => saved.set(true),
            Err(error) => errors::report_error(error),
        }
    };
    // An edit after a save is unsaved again.
    effect(move || {
        name.with(|_| ());
        untracked(|| saved.set(false));
    });
    card("settings.name.title")
        .child(field::text_field(name, "").test_id("settings-name"))
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_3()
                .child(view().test_id("settings-save").child(button_with(
                    locale::text("settings.name.save"),
                    ButtonVariant::Primary,
                    ButtonSize::Medium,
                    false,
                    None,
                    save,
                )))
                .child(when(
                    move || saved.get(),
                    || text::muted(locale::text("settings.name.saved")).into_element(),
                )),
        )
}

/// The UI language: each choice named in its own language.
fn language_card() -> impl IntoElement {
    card("settings.language.title").child(view().flex_row().flex_wrap().gap_2().children(
        locale::CHOICES.map(|(code, name)| {
            choice_button(
                name,
                name,
                move || {
                    let current = locale::app_locale();
                    current == code || (current.is_empty() && code == "en")
                },
                false,
                move || locale::set_app_locale(code),
            )
        }),
    ))
}

/// Light or dark, flipped at once.
fn appearance_card() -> impl IntoElement {
    card("settings.appearance.title")
        .child(text::muted(move || {
            if dark() {
                locale::text("settings.appearance.dark")()
            } else {
                locale::text("settings.appearance.light")()
            }
        }))
        .child(
            view()
                .flex_row()
                .child(view().test_id("settings-appearance").child(button_with(
                    locale::text("settings.appearance.toggle"),
                    ButtonVariant::Outline,
                    ButtonSize::Medium,
                    false,
                    None,
                    appearance::toggle,
                ))),
        )
        .child(palette_picker())
}

/// The palette the app draws with, saved as it changes.
fn palette_picker() -> impl IntoElement {
    let picked = signal(Some(SharedString::from(appearance::palette())));
    effect(move || {
        if let Some(key) = picked.get() {
            untracked(|| {
                if appearance::palette() != key.as_ref() {
                    appearance::set_palette(&key);
                }
            });
        }
    });
    let items = appearance::PALETTES
        .iter()
        .map(|p| select::choice(p.key, p.name))
        .collect();
    view()
        .gap_1()
        .test_id("settings-palette")
        .child(text::muted(locale::text("settings.appearance.palette")))
        .child(select::select_field("Palette", items, picked, "Default"))
}

/// What telemetry the user consents to (off until they choose), saved as
/// it changes, with what each choice means.
fn telemetry_card() -> impl IntoElement {
    card("settings.telemetry.title")
        .child(text::muted(locale::text("settings.telemetry.label")))
        .child(
            view()
                .flex_row()
                .flex_wrap()
                .gap_2()
                .test_id("settings-telemetry")
                .children(TelemetryMode::ALL.map(|mode| {
                    let (label, name, _) = mode_strings(mode);
                    choice_button(
                        locale::text(label),
                        name,
                        move || telemetry::mode() == mode,
                        false,
                        move || telemetry::set_mode(mode),
                    )
                })),
        )
        .child(text::muted(move || {
            locale::text(mode_strings(telemetry::mode()).2)()
        }))
}

/// A mode's label key, its accessible name (the same in every language,
/// for tests) and the key of the line explaining it.
fn mode_strings(mode: TelemetryMode) -> (&'static str, &'static str, &'static str) {
    match mode {
        TelemetryMode::Off => (
            "settings.telemetry.off",
            "Telemetry off",
            "settings.telemetry.off_note",
        ),
        TelemetryMode::Local => (
            "settings.telemetry.local",
            "Telemetry local",
            "settings.telemetry.local_note",
        ),
        TelemetryMode::Remote => (
            "settings.telemetry.remote",
            "Telemetry remote",
            "settings.telemetry.remote_note",
        ),
    }
}
