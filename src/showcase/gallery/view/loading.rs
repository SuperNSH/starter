//! The gallery's loading states: spinners, a busy button, determinate and
//! indeterminate progress, skeletons that give way to content, and an
//! empty state. Everything runs on the app clock.

use std::time::Duration;

use super::*;

/// A spinner `size` points across: a ring with one bright arc, turning.
pub(super) fn spinner(size: f32) -> impl IntoElement {
    view()
        .size(px(size))
        .rounded_full()
        .border_2()
        .border_color(move || theme().muted)
        .animate_spin()
        .label("Loading")
        .child(
            view()
                .absolute()
                .top(px(-2.0))
                .left(px(size / 2.0 - 3.0))
                .size(px(4.0))
                .rounded_full()
                .bg(move || theme().primary),
        )
}

/// A skeleton bar that pulses, `width` points wide (None: the full row).
fn pulse(width: Option<f32>, height: f32) -> impl IntoElement {
    let bar = view()
        .h(px(height))
        .rounded(move || theme().radius)
        .bg(move || theme().muted)
        .animate_pulse();
    match width {
        Some(w) => bar.w(px(w)),
        None => bar.w_full(),
    }
}

/// The profile card's skeleton: the same shape as the card it stands for.
fn profile_skeleton() -> impl IntoElement {
    layout::card()
        .test_id("loading-skeleton")
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_3()
                .child(
                    view()
                        .size(px(40.0))
                        .rounded_full()
                        .bg(move || theme().muted)
                        .animate_pulse(),
                )
                .child(
                    view()
                        .flex_1()
                        .gap_2()
                        .child(pulse(Some(140.0), 12.0))
                        .child(pulse(Some(90.0), 10.0)),
                ),
        )
        .child(pulse(None, 10.0))
        .child(pulse(None, 10.0))
        .child(pulse(Some(180.0), 10.0))
}

fn profile_card() -> impl IntoElement {
    layout::card()
        .child(
            view()
                .flex_row()
                .items_center()
                .gap_3()
                .child(avatar::avatar_image(|| None, "Grace Hopper", 40.0))
                .child(
                    view()
                        .flex_1()
                        .child(text::body("Grace Hopper"))
                        .child(text::muted(locale::text("gallery.loading.profile_role"))),
                ),
        )
        .child(text::body(locale::text("gallery.loading.profile_bio")))
}

/// An empty state: what is missing, why, and the one action that fills it.
fn empty_state(on_create: impl Fn() + 'static) -> impl IntoElement {
    view()
        .w_full()
        .items_center()
        .gap_2()
        .py_6()
        .px_4()
        .rounded_lg()
        .border_1()
        .border_color(move || theme().border)
        .child(
            view()
                .size(px(44.0))
                .rounded_full()
                .items_center()
                .justify_center()
                .bg(move || theme().muted)
                .child(
                    text("∅")
                        .text_lg()
                        .text_color(move || theme().muted_foreground),
                ),
        )
        .child(text::section_title(locale::text("gallery.loading.empty")))
        .child(text::muted(locale::text("gallery.loading.empty_hint")))
        .child(button::button_with(
            locale::text("gallery.loading.run_report"),
            button::ButtonVariant::Outline,
            button::ButtonSize::Small,
            false,
            None,
            on_create,
        ))
}

pub(super) fn loading_section() -> impl IntoElement {
    let saving = signal(false);
    let saved = signal(0_u32);
    let upload = signal(0.0_f32);
    let uploading = signal(false);
    let loaded = signal(false);
    let reports = signal(0_u32);
    // The upload advances on the clock while it runs.
    effect(move || {
        set_interval(Duration::from_millis(200), move || {
            if uploading.get_untracked() {
                let next = (upload.get_untracked() + 0.1).min(1.0);
                batch(|| {
                    upload.set(next);
                    if next >= 1.0 {
                        uploading.set(false);
                    }
                });
            }
        });
    });
    let save = move || {
        saving.set(true);
        set_timeout(Duration::from_millis(1200), move || {
            batch(|| {
                saving.set(false);
                saved.update(|n| *n += 1);
            })
        });
    };
    let reload = move || {
        loaded.set(false);
        set_timeout(Duration::from_millis(1500), move || loaded.set(true));
    };
    reload();
    layout::section(
        heading("Loading"),
        view()
            .flex_col()
            .gap_4()
            .child(
                view()
                    .flex_row()
                    .flex_wrap()
                    .items_center()
                    .gap_4()
                    .child(spinner(16.0))
                    .child(spinner(24.0))
                    .child(spinner(32.0))
                    .child(
                        button::button_with(
                            move || {
                                if saving.get() {
                                    tf("gallery.loading.saving", &[])
                                } else {
                                    tf("gallery.loading.save", &[])
                                }
                            },
                            button::ButtonVariant::Primary,
                            button::ButtonSize::Medium,
                            move || saving.get(),
                            Some("Save changes"),
                            save,
                        )
                        .child(when(move || saving.get(), || spinner(14.0))),
                    )
                    .child(text::muted(move || match saved.get() {
                        0 => tf("gallery.loading.not_saved", &[]),
                        n => tf("gallery.loading.saved", &[("n", n.to_string())]),
                    })),
            )
            .child(
                view()
                    .gap_2()
                    .child(
                        view()
                            .flex_row()
                            .items_center()
                            .gap_3()
                            .child(text::body(move || {
                                let pct = (upload.get() * 100.0).round() as u32;
                                if pct >= 100 {
                                    tf("gallery.loading.upload_done", &[])
                                } else {
                                    tf("gallery.loading.upload", &[("pct", pct.to_string())])
                                }
                            }))
                            .child(view().flex_1())
                            .child(button::button_with(
                                locale::text("gallery.loading.start_upload"),
                                button::ButtonVariant::Outline,
                                button::ButtonSize::Small,
                                move || uploading.get(),
                                None,
                                move || {
                                    upload.set(0.0);
                                    uploading.set(true);
                                },
                            )),
                    )
                    .child(controls::progress(move || upload.get() * 100.0)),
            )
            .child(
                view()
                    .gap_2()
                    .child(text::muted(locale::text("gallery.loading.syncing")))
                    .child(controls::progress_indeterminate()),
            )
            .child(
                view()
                    .gap_2()
                    .child(
                        view()
                            .flex_row()
                            .items_center()
                            .gap_3()
                            .child(text::body(move || {
                                if loaded.get() {
                                    tf("gallery.loading.profile_loaded", &[])
                                } else {
                                    tf("gallery.loading.profile_loading", &[])
                                }
                            }))
                            .child(view().flex_1())
                            .child(button::button_with(
                                locale::text("gallery.loading.reload"),
                                button::ButtonVariant::Ghost,
                                button::ButtonSize::Small,
                                false,
                                None,
                                reload,
                            )),
                    )
                    .child(when(loaded, profile_card).otherwise(profile_skeleton)),
            )
            .child(when(
                move || reports.get() == 0,
                move || empty_state(move || reports.update(|n| *n += 1)),
            ))
            .child(when(
                move || reports.get() > 0,
                move || {
                    text::body(move || {
                        tf(
                            "gallery.loading.reports",
                            &[("n", reports.get().to_string())],
                        )
                    })
                },
            )),
    )
}
