//! The app's family and size on a widget that draws text.

use nsh::jni::{
    JNIEnv,
    errors::Result,
    objects::{JClass, JObject, JValue},
};

use super::jvm::call;
use crate::native::typeface;

const COMPLEX_UNIT_SP: i32 = 2;
const DEFAULT_SP: f64 = 16.0;

/// Sizes `view`'s text and, when TSX named a family, sets it at CSS
/// `weight`; a family that cannot be read leaves the widget's own.
pub(super) fn apply(env: &mut JNIEnv<'_>, view: &JObject<'_>, weight: i32) -> Result<()> {
    let asked = typeface::control();
    let size = asked.as_ref().map_or(DEFAULT_SP, |(_, size)| *size);
    call(
        env,
        view,
        "setTextSize",
        "(IF)V",
        &[JValue::Int(COMPLEX_UNIT_SP), JValue::Float(size as f32)],
    )?;
    if let Some((family, _)) = asked
        && let Err(error) = set_family(env, view, &family, weight)
    {
        super::jvm::report_error(env, "setting the typeface", &error);
    }
    Ok(())
}

fn set_family(env: &mut JNIEnv<'_>, view: &JObject<'_>, family: &str, weight: i32) -> Result<()> {
    let context = env
        .call_method(view, "getContext", "()Landroid/content/Context;", &[])?
        .l()?;
    let loader = env
        .call_method(&context, "getClassLoader", "()Ljava/lang/ClassLoader;", &[])?
        .l()?;
    // why: fonts the app registers with NSH are resolved only by its
    // TextLayouts.typeface, not by Typeface.create.
    let name = env.new_string("com.longbridge.nsh.TextLayouts")?;
    let class = env
        .call_method(
            &loader,
            "loadClass",
            "(Ljava/lang/String;)Ljava/lang/Class;",
            &[JValue::Object(&name)],
        )?
        .l()?;
    let family = env.new_string(family)?;
    let face = env
        .call_static_method(
            JClass::from(class),
            "typeface",
            "(Ljava/lang/String;IZ)Landroid/graphics/Typeface;",
            &[
                JValue::Object(&family),
                JValue::Int(weight),
                JValue::Bool(0),
            ],
        )?
        .l()?;
    call(
        env,
        view,
        "setTypeface",
        "(Landroid/graphics/Typeface;)V",
        &[JValue::Object(&face)],
    )
}
