use nsh_base::theme;
use nsh_core::{
    element::{FileAsset, Image, ImageAsset, asset},
    prelude::*,
};

use super::{caption, section, tool_button};
use crate::store::locale;

const PHOTO: ImageAsset = asset!("canvas/photo.png");

const PHOTO_TINY: ImageAsset = asset!("canvas/photo-tiny.png");

const PLACEHOLDER: ImageAsset = asset!("canvas/placeholder.png");

const CLIP: FileAsset = asset!("canvas/loop.mp4");

fn clock(seconds: f32) -> String {
    let s = seconds.max(0.0) as u32;
    format!("{}:{:02}", s / 60, s % 60)
}

fn frame(image: Image) -> Image {
    image
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().muted)
}

#[component]
fn Images() -> impl IntoElement {
    view()
        .gap_3()
        .child(
            view()
                .gap_2()
                .child(
                    frame(image(PHOTO))
                        .placeholder(PLACEHOLDER)
                        .fade_duration(250.0)
                        .object_fit(ResizeMode::Cover)
                        .w_full()
                        .h(px(110.0)),
                )
                .child(caption(
                    "image-placeholder-note",
                    locale::text("canvas.media.placeholder_note"),
                )),
        )
        .child(
            view()
                .flex_row()
                .gap_3()
                .child(
                    view()
                        .flex_1()
                        .gap_2()
                        .child(
                            frame(image(PHOTO_TINY))
                                .object_fit(ResizeMode::Cover)
                                .blur_radius(px(4.0))
                                .w_full()
                                .h(px(76.0)),
                        )
                        .child(caption(
                            "blur-up-tiny",
                            locale::text("canvas.media.blurred"),
                        )),
                )
                .child(
                    view()
                        .flex_1()
                        .gap_2()
                        .child(
                            frame(image(PHOTO))
                                .object_fit(ResizeMode::Cover)
                                .w_full()
                                .h(px(76.0)),
                        )
                        .child(caption("blur-up-full", locale::text("canvas.media.sharp"))),
                ),
        )
}

#[component]
fn Player() -> impl IntoElement {
    let playing = signal(false);
    let time = signal(0.0_f32);
    let duration = signal(0.0_f32);
    let error = signal(None::<String>);
    let loaded = computed(move || duration.get() > 0.0 && error.get().is_none());
    let readout = move || match error.get() {
        Some(message) => message,
        None => format!("{} / {}", clock(time.get()), clock(duration.get())),
    };
    view()
        .gap_3()
        .child(
            video(CLIP.uri)
                .paused(move || !playing.get())
                .muted(true)
                .repeat(true)
                .controls(false)
                .test_id("video")
                .label("Bundled clip")
                .on_load(move |info: &VideoInfo| {
                    batch(|| {
                        duration.set(info.duration);
                        error.set(None);
                    });
                })
                .on_progress(move |e: &VideoProgress| {
                    batch(|| {
                        time.set(e.current_time);
                        duration.set(e.duration);
                    });
                })
                .on_error(move |message: &str| error.set(Some(message.to_owned())))
                .rounded(move || theme().radius)
                .overflow_hidden()
                .border_1()
                .border_color(move || theme().border)
                .bg(move || theme().muted)
                .h(px(120.0))
                .w_full(),
        )
        .child(
            view()
                .flex_row()
                .gap_2()
                .items_center()
                .child(view().test_id("video-play").child(tool_button(
                    move || {
                        locale::text(if playing.get() {
                            "canvas.action.pause"
                        } else {
                            "canvas.action.play"
                        })()
                    },
                    move || !loaded.get(),
                    move || playing.update(|p| *p = !*p),
                )))
                .child(caption("video-time", readout)),
        )
}

#[component]
pub(crate) fn Media() -> impl IntoElement {
    view().child(section(
        locale::text("canvas.media.title"),
        locale::text("canvas.media.subtitle"),
        view()
            .gap_4()
            .child(images())
            .child(player())
            .child(caption("clip-note", locale::text("canvas.media.clip_note"))),
    ))
}
