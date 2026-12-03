use std::sync::OnceLock;

use nsh_base::theme;
use nsh_core::{
    prelude::*,
    shader::{Shader, ShaderError},
};

use super::{caption, section, tool_button};
use crate::store::locale;

const AURORA: &str = r#"
struct Uniforms {
    tint: vec3f,
    drift: f32,
}

fn band(uv: vec2f, phase: f32, drift: f32) -> f32 {
    let w = uv.x * 2.4 + nsh.time * drift + phase;
    let crest = sin(w) * 0.5 + 0.5;
    return 1.0 - smoothstep(0.1, 0.85, uv.y - crest * 0.45);
}

fn shade(uv: vec2f) -> vec4f {
    let a = band(uv, 0.0, uniforms.drift) * 0.7;
    let b = band(uv, 1.7, uniforms.drift * 1.4) * 0.5;
    let glow = clamp(a + b, 0.0, 1.0);
    return vec4f(uniforms.tint * (0.55 + 0.45 * glow), glow * 0.9);
}
"#;

fn program() -> Result<Shader, ShaderError> {
    static PROGRAM: OnceLock<Result<Shader, ShaderError>> = OnceLock::new();
    PROGRAM.get_or_init(|| Shader::compile(AURORA)).clone()
}

#[component]
pub(crate) fn ShaderDemo() -> impl IntoElement {
    let paused = signal(false);
    let drift = signal(0.7_f32);
    let stage = match program() {
        Ok(compiled) => shader()
            .source(compiled)
            .uniform("tint", move || color(theme().chart_3))
            .uniform("drift", move || drift.get())
            .paused(move || paused.get())
            .h(px(170.0))
            .rounded(move || theme().radius)
            .overflow_hidden()
            .bg(move || theme().muted)
            .test_id("shader-view")
            .label("Aurora shader")
            .child(
                text(locale::text("canvas.shader.over"))
                    .text_xs()
                    .text_color(move || theme().foreground.opacity(0.7)),
            )
            .into_element(),
        Err(_) => view()
            .h(px(170.0))
            .rounded(move || theme().radius)
            .bg(move || theme().muted)
            .items_center()
            .justify_center()
            .child(
                text(locale::text("canvas.shader.unavailable"))
                    .text_xs()
                    .text_color(move || theme().muted_foreground),
            )
            .into_element(),
    };
    view().child(section(
        locale::text("canvas.shader.title"),
        locale::text("canvas.shader.subtitle"),
        view()
            .gap_3()
            .child(stage)
            .child(
                view()
                    .flex_row()
                    .gap_2()
                    .child(view().test_id("shader-pause").child(tool_button(
                        move || {
                            locale::text(if paused.get() {
                                "canvas.action.resume"
                            } else {
                                "canvas.action.pause"
                            })()
                        },
                        false,
                        move || paused.update(|p| *p = !*p),
                    )))
                    .child(tool_button(
                        locale::text("canvas.shader.calm"),
                        false,
                        move || drift.set(0.2),
                    ))
                    .child(tool_button(
                        locale::text("canvas.shader.swift"),
                        false,
                        move || drift.set(1.6),
                    )),
            )
            .child(caption("shader-note", locale::text("canvas.shader.note"))),
    ))
}
