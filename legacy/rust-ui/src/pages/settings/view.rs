use nsh_core::prelude::*;

use crate::routes::Route;
use crate::services::auth::{ProviderId, oauth};
use crate::services::telemetry::TelemetryMode;
use crate::services::{secrets, time};
use crate::store::{appearance, config, errors, locale, nav, session, telemetry};
use crate::ui::{
    button::{ButtonSize, ButtonVariant, button_with, choice_button},
    field, layout, select, text,
};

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
            .child(telemetry_card())
            .child(super::updates::updates_card()),
    )
}

fn card(title: &'static str) -> View {
    layout::card().child(text::section_title(locale::text(title)))
}

fn account_card() -> impl IntoElement {
    card("settings.account.title").child(
        when(
            || session::user().is_some(),
            || {
                view()
                    .gap_2()
                    .test_id("settings-account")
                    .child(text::body(move || {
                        session::user()
                            .map(|user| user.display_name)
                            .unwrap_or_default()
                    }))
                    .child(account_row("settings.account.provider", || {
                        session::account()
                            .map(|account| provider_name(account.provider))
                            .unwrap_or_default()
                    }))
                    .child(account_row(
                        "settings.account.expires",
                        || match session::account().and_then(|account| account.expires_at) {
                            Some(at) => format!("{} UTC", time::format_time(at as f64 * 1000.0)),
                            None => locale::text("settings.account.expires_none")(),
                        },
                    ))
                    .child(account_row("settings.account.store", || {
                        locale::text(store_key(secrets::store_name()))()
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

fn account_row(label: &'static str, value: impl Fn() -> String + 'static) -> impl IntoElement {
    text::muted(move || format!("{}: {}", locale::text(label)(), value()))
}

fn provider_name(id: ProviderId) -> String {
    match id {
        ProviderId::Email => locale::text("settings.account.provider.email")(),
        social => oauth::label(social).to_string(),
    }
}

fn store_key(name: &str) -> &'static str {
    match name {
        "keychain" => "settings.account.store.keychain",
        "keystore" => "settings.account.store.keystore",
        "browser" => "settings.account.store.browser",
        "credential_manager" => "settings.account.store.credential_manager",
        "secret_service" => "settings.account.store.secret_service",
        "memory" => "settings.account.store.memory",
        _ => "settings.account.store.none",
    }
}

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
        .child(when(appearance::offers_glass, interface_style_row))
}

fn interface_style_row() -> impl IntoElement {
    view()
        .gap_1()
        .test_id("settings-interface-style")
        .child(text::muted(locale::text(
            "settings.appearance.interface_style",
        )))
        .child(
            view().flex_row().flex_wrap().gap_2().children(
                [
                    (
                        appearance::InterfaceStyle::Classic,
                        "settings.appearance.classic",
                        "Classic",
                    ),
                    (
                        appearance::InterfaceStyle::Glass,
                        "settings.appearance.glass",
                        "Glass",
                    ),
                ]
                .map(|(style, label, name)| {
                    choice_button(
                        locale::text(label),
                        name,
                        move || appearance::interface_style() == style,
                        false,
                        move || appearance::set_interface_style(style),
                    )
                }),
            ),
        )
        .child(text::muted(locale::text("settings.appearance.glass_note")))
}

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
