//! `Shaders`: checks a WGSL body the app writes, with the errors of the compiler.

use nsh_core::prelude::*;

/// Where a shader did not compile: what is wrong and the place in the source.
#[derive(Clone, Debug, PartialEq, JsObject)]
pub struct ShaderFault {
    /// What is wrong.
    pub message: String,
    /// The line, from 1 (0 when the error is not at a place in the source).
    pub line: f64,
    /// The column in bytes, from 1 (0 when there is none).
    pub column: f64,
}

/// The WGSL compiler the app's shaders go through.
#[module]
pub struct Shaders;

#[module]
impl Shaders {
    /// Compiles the WGSL `source`, which defines `fn shade(uv: vec2f) -> vec4f`:
    /// null when it compiles, else the error with its line and column.
    pub fn check(source: String) -> Option<ShaderFault> {
        nsh_core::shader::Shader::compile(&source)
            .err()
            .map(|error| ShaderFault {
                message: error.message,
                line: f64::from(error.line),
                column: f64::from(error.column),
            })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_valid_body_compiles_with_no_fault() {
        let source = "fn shade(uv: vec2f) -> vec4f {\n    return vec4f(uv, 0.0, 1.0);\n}\n";
        assert!(Shaders::check(source.to_owned()).is_none());
    }

    #[test]
    fn a_broken_body_is_reported() {
        let source = "fn shade(uv: vec2f) -> vec4f { return 1; }";
        let fault = Shaders::check(source.to_owned()).expect("a fault");
        assert!(!fault.message.is_empty());
        assert!(fault.line > 0.0, "{fault:?}");
    }
}
