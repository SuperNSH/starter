//! The four WGSL demos. Each is one `shade(uv)` over the same uniform
//! block: the app's clock (`time`, so pause and speed are the app's), two
//! theme tints, two parameters, a view center and zoom, and the pointer.

use std::sync::OnceLock;

use nsh_core::shader::{Shader, ShaderError};

/// Prepends the shared uniform block to a demo's body.
macro_rules! with_uniforms {
    ($body:literal) => {
        concat!(
            "struct Uniforms {
    tint_a: vec3f,
    time: f32,
    tint_b: vec3f,
    a: f32,
    center: vec2f,
    pointer: vec2f,
    b: f32,
    zoom: f32,
}

fn aspect() -> f32 {
    return nsh.size.x / max(nsh.size.y, 1.0);
}
",
            $body
        )
    };
}

/// Layered sine waves through a cosine palette; `a` is the scale, `b`
/// the swirl around the center.
const PLASMA: &str = with_uniforms!(
    r#"
fn shade(uv: vec2f) -> vec4f {
    let p = (uv - 0.5) * vec2f(aspect(), 1.0) * uniforms.a;
    let t = uniforms.time;
    let swirl = uniforms.b * atan2(p.y, p.x);
    var v = sin(p.x + t) + sin(p.y * 1.3 - t * 0.7);
    v = v + sin(p.x * 0.7 + p.y * 0.9 + t * 1.1) + sin(length(p) * 1.5 - t * 1.6 + swirl);
    let k = 0.5 + 0.5 * sin((v * 0.25 + 0.5) * 6.2831 + vec3f(0.0, 2.1, 4.2));
    return vec4f(mix(uniforms.tint_a, uniforms.tint_b, k), 1.0);
}
"#
);

/// The Mandelbrot set, or (`b` = 1) a Julia set whose constant circles
/// with time; `a` is the iteration limit, `center` and `zoom` the view.
const FRACTAL: &str = with_uniforms!(
    r#"
fn shade(uv: vec2f) -> vec4f {
    let p = (uv - 0.5) * vec2f(aspect(), 1.0) * 3.0 / uniforms.zoom + uniforms.center;
    let julia = uniforms.b > 0.5;
    let turn = uniforms.time * 0.3;
    let k = vec2f(0.7885 * cos(turn), 0.7885 * sin(turn));
    var z = select(vec2f(0.0), p, julia);
    let c = select(p, k, julia);
    let limit = i32(clamp(uniforms.a, 1.0, 512.0));
    var i = 0;
    loop {
        if (i >= limit || dot(z, z) > 16.0) {
            break;
        }
        z = vec2f(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
        i = i + 1;
    }
    if (i >= limit) {
        return vec4f(uniforms.tint_a * 0.08, 1.0);
    }
    let s = (f32(i) - log2(log2(dot(z, z))) + 4.0) / f32(limit);
    let band = 0.5 + 0.5 * cos(6.2831 * (s * 3.0 + vec3f(0.0, 0.33, 0.67)));
    return vec4f(mix(uniforms.tint_a, uniforms.tint_b, band), 1.0);
}
"#
);

/// Rings spreading from the pointer over a grid; `a` is the amplitude,
/// `b` the ring frequency.
const RIPPLE: &str = with_uniforms!(
    r#"
fn shade(uv: vec2f) -> vec4f {
    let toward = (uv - uniforms.pointer) * vec2f(aspect(), 1.0);
    let d = length(toward);
    let wave = sin(d * uniforms.b - uniforms.time * 6.0) * exp(-d * 3.0) * uniforms.a;
    let bent = uv + normalize(toward + vec2f(0.00001)) * wave * 0.04;
    let g = abs(fract(bent * vec2f(aspect(), 1.0) * 10.0) - 0.5);
    let line = 1.0 - smoothstep(0.0, 0.06, min(g.x, g.y));
    let base = mix(uniforms.tint_a, uniforms.tint_b, bent.y);
    return vec4f(base * (0.8 + 0.4 * wave) + line * 0.2, 1.0);
}
"#
);

/// A sphere melting into a box over a floor, sphere-traced; `a` is the
/// smooth union's blend, `b` the light's angle in radians.
const RAYMARCH: &str = with_uniforms!(
    r#"
fn sd_box(p: vec3f, b: vec3f) -> f32 {
    let q = abs(p) - b;
    return length(max(q, vec3f(0.0))) + min(max(q.x, max(q.y, q.z)), 0.0);
}

fn smin(a: f32, b: f32, k: f32) -> f32 {
    let h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

fn scene(at: vec3f) -> f32 {
    let t = uniforms.time;
    let c = cos(t * 0.5);
    let s = sin(t * 0.5);
    let p = vec3f(c * at.x - s * at.z, at.y, s * at.x + c * at.z);
    let ball = length(p - vec3f(sin(t) * 0.6, 0.0, 0.0)) - 0.55;
    let cube = sd_box(p + vec3f(sin(t) * 0.6, 0.0, 0.0), vec3f(0.4));
    return min(smin(ball, cube, max(uniforms.a, 0.001)), at.y + 0.9);
}

fn normal_at(p: vec3f) -> vec3f {
    let e = vec2f(0.001, 0.0);
    return normalize(vec3f(
        scene(p + e.xyy) - scene(p - e.xyy),
        scene(p + e.yxy) - scene(p - e.yxy),
        scene(p + e.yyx) - scene(p - e.yyx),
    ));
}

fn shade(uv: vec2f) -> vec4f {
    let q = (vec2f(uv.x, 1.0 - uv.y) - 0.5) * vec2f(aspect(), 1.0);
    let origin = vec3f(0.0, 0.3, 3.0);
    let ray = normalize(vec3f(q, -1.5));
    var d = 0.0;
    var hit = false;
    for (var i = 0; i < 80; i = i + 1) {
        let h = scene(origin + ray * d);
        if (h < 0.001) {
            hit = true;
            break;
        }
        d = d + h;
        if (d > 20.0) {
            break;
        }
    }
    let sky = mix(uniforms.tint_b * 0.6, uniforms.tint_b * 0.2, uv.y);
    if (!hit) {
        return vec4f(sky, 1.0);
    }
    let p = origin + ray * d;
    let n = normal_at(p);
    let light = normalize(vec3f(cos(uniforms.b), 0.8, sin(uniforms.b)));
    let diffuse = max(dot(n, light), 0.0);
    let rim = pow(1.0 - max(dot(n, -ray), 0.0), 3.0);
    let base = select(uniforms.tint_a, uniforms.tint_b, p.y < -0.85);
    let lit = base * (0.2 + 0.8 * diffuse) + rim * 0.3;
    return vec4f(mix(lit, sky, clamp(d / 20.0, 0.0, 1.0)), 1.0);
}
"#
);

/// A demo: its tab name, what it shows, and its source.
pub(crate) struct Demo {
    pub name: &'static str,
    pub about: &'static str,
    pub source: &'static str,
}

pub(crate) const DEMOS: [Demo; 4] = [
    Demo {
        name: "Plasma",
        about: "Layered sine waves through a palette of the theme's chart colors",
        source: PLASMA,
    },
    Demo {
        name: "Fractal",
        about: "Mandelbrot and Julia sets; drag to pan, zoom with the buttons",
        source: FRACTAL,
    },
    Demo {
        name: "Ripple",
        about: "Rings spreading from where you touch or drag",
        source: RIPPLE,
    },
    Demo {
        name: "Raymarch",
        about: "A sphere melting into a box, sphere-traced per pixel",
        source: RAYMARCH,
    },
];

/// Demo `i`'s program, compiled once; views showing it share it.
pub(crate) fn program(i: usize) -> Result<Shader, ShaderError> {
    static PROGRAMS: [OnceLock<Result<Shader, ShaderError>>; 4] = [const { OnceLock::new() }; 4];
    PROGRAMS[i]
        .get_or_init(|| Shader::compile(DEMOS[i].source))
        .clone()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_demo_compiles_with_the_shared_uniforms() {
        for (i, demo) in DEMOS.iter().enumerate() {
            let shader = program(i).unwrap_or_else(|e| panic!("{}: {e}", demo.name));
            let names: Vec<&str> = shader.uniforms().iter().map(|u| &*u.name).collect();
            assert_eq!(
                names,
                [
                    "tint_a", "time", "tint_b", "a", "center", "pointer", "b", "zoom"
                ],
                "{}",
                demo.name
            );
            // The app's clock drives them, not the platform's.
            assert!(!shader.animated(), "{} reads nsh.time", demo.name);
        }
    }

    #[test]
    fn a_broken_body_is_reported() {
        assert!(
            Shader::compile(with_uniforms!("fn shade(uv: vec2f) -> vec4f { return 1; }")).is_err()
        );
    }
}
