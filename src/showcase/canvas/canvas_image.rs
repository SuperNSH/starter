use nsh_base::theme;
use nsh_core::{
    Bounds, Points,
    element::{ImageAsset, asset},
    geometry::ScaledPixels,
    prelude::*,
};

use super::{Palette, caption, section};
use crate::store::locale;
use rust_i18n::t;

const PHOTO: ImageAsset = asset!("canvas/photo.png");

fn crop_fits(width: f32, height: f32) -> bool {
    let (w, h) = (PHOTO.size.width.0, PHOTO.size.height.0);
    width >= w + 24.0 && height >= 12.0 + h * 3.0 + 28.0 + h
}

fn draw(width: f32, height: f32) -> Painter {
    let c = Palette::now();
    let (w, h) = (PHOTO.size.width.0, PHOTO.size.height.0);
    let mut p = Painter::new()
        .stroke_color(c.border)
        .line_width(1.0)
        .stroke_rect(Bounds::new(point(px(12.0), px(12.0)), size(px(w), px(h))))
        .draw_image(
            PHOTO.url,
            Bounds::new(point(px(12.0), px(12.0)), size(px(w), px(h))),
        );
    if width >= w * 2.0 + 24.0 {
        p = p
            .stroke_rect(Bounds::new(
                point(px(12.0), px(12.0 + h + 14.0)),
                size(px(w * 2.0), px(h * 2.0)),
            ))
            .draw_image(
                PHOTO.url,
                Bounds::new(
                    point(px(12.0), px(12.0 + h + 14.0)),
                    size(px(w * 2.0), px(h * 2.0)),
                ),
            );
    }
    if crop_fits(width, height) {
        let top = 12.0 + h * 3.0 + 28.0;
        p = p
            .stroke_rect(Bounds::new(point(px(12.0), px(top)), size(px(w), px(h))))
            .draw_image_part(
                PHOTO.url,
                Some(Bounds::new(
                    point(ScaledPixels(w / 2.0), ScaledPixels(0.0)),
                    size(ScaledPixels(w / 2.0), ScaledPixels(h)),
                )),
                Bounds::new(point(px(12.0), px(top)), size(px(w), px(h))),
            );
    }
    p
}

const HEIGHT: f32 = 300.0;

#[component]
pub(crate) fn ImageOnCanvas() -> impl IntoElement {
    let canvas_width = signal(0.0_f32);
    let canvas_height = signal(0.0_f32);
    let height = HEIGHT;
    let canvas = canvas(move || draw(canvas_width.get(), height))
        .h(px(height))
        .test_id("canvas-image")
        .label("Image specimen")
        .on_layout(move |frame: &Bounds<Points>| {
            canvas_width.set(frame.size.width.0);
            canvas_height.set(frame.size.height.0);
        })
        .rounded(move || theme().radius)
        .border_1()
        .border_color(move || theme().border)
        .bg(move || theme().muted);
    view().child(section(
        locale::text("canvas.image.title"),
        locale::text("canvas.image.subtitle"),
        view()
            .gap_3()
            .child(canvas)
            .child(caption("canvas-image-note", move || {
                locale::app_locale();
                t!(
                    "canvas.image.note",
                    w = canvas_width.get().round() as i32,
                    h = canvas_height.get().round() as i32
                )
                .to_string()
            })),
    ))
}

#[cfg(test)]
mod tests {
    #[test]
    fn the_shipped_height_has_room_for_the_crop() {
        assert!(super::crop_fits(400.0, super::HEIGHT));
    }
}
