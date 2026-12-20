//! The JNI calls the widgets share: constants read from the framework,
//! colours, string arrays, a listener's arguments and the size a view needs.

use nsh::ComponentContext;
use nsh::jni::{
    JNIEnv,
    errors::Result,
    objects::{JObject, JObjectArray, JString, JValue},
};

/// The steps a `SeekBar` or a `ProgressBar` is divided into.
pub(super) const STEPS: i32 = 1000;

/// The thumb, track and box colour of an unchecked control given a tint.
pub(super) const OFF_GREY: [f64; 3] = [0.62, 0.62, 0.62];

/// Calls `name`, which returns nothing, on `object`.
pub(super) fn call(
    env: &mut JNIEnv<'_>,
    object: &JObject<'_>,
    name: &str,
    sig: &str,
    args: &[JValue<'_, '_>],
) -> Result<()> {
    env.call_method(object, name, sig, args)?.v()
}

/// The `int` constant `name` of `class` (`"android/R$attr"`).
pub(super) fn constant(env: &mut JNIEnv<'_>, class: &str, name: &str) -> Result<i32> {
    env.get_static_field(class, name, "I")?.i()
}

/// `[r, g, b]` (each 0 to 1) as an Android colour int with `alpha`.
pub(super) fn argb(rgb: [f64; 3], alpha: u8) -> i32 {
    let channel = |v: f64| (v.clamp(0.0, 1.0) * 255.0).round() as u32;
    let packed = (u32::from(alpha) << 24)
        | (channel(rgb[0]) << 16)
        | (channel(rgb[1]) << 8)
        | channel(rgb[2]);
    i32::from_ne_bytes(packed.to_ne_bytes())
}

/// `ColorStateList.valueOf(color)`.
pub(super) fn colours<'l>(env: &mut JNIEnv<'l>, color: i32) -> Result<JObject<'l>> {
    env.call_static_method(
        "android/content/res/ColorStateList",
        "valueOf",
        "(I)Landroid/content/res/ColorStateList;",
        &[JValue::Int(color)],
    )?
    .l()
}

/// A `ColorStateList` that is `on` while checked and `off` otherwise.
pub(super) fn checked_colours<'l>(env: &mut JNIEnv<'l>, on: i32, off: i32) -> Result<JObject<'l>> {
    let checked = constant(env, "android/R$attr", "state_checked")?;
    let states = env.new_object_array(2, "[I", JObject::null())?;
    let first = env.new_int_array(1)?;
    env.set_int_array_region(&first, 0, &[checked])?;
    env.set_object_array_element(&states, 0, &first)?;
    let rest = env.new_int_array(0)?;
    env.set_object_array_element(&states, 1, &rest)?;
    let list = env.new_int_array(2)?;
    env.set_int_array_region(&list, 0, &[on, off])?;
    env.new_object(
        "android/content/res/ColorStateList",
        "([[I[I)V",
        &[JValue::Object(&states), JValue::Object(&list)],
    )
}

/// `items` as a `String[]`.
pub(super) fn string_array<'l>(env: &mut JNIEnv<'l>, items: &[String]) -> Result<JObjectArray<'l>> {
    let array = env.new_object_array(items.len() as i32, "java/lang/String", JObject::null())?;
    for (at, item) in items.iter().enumerate() {
        let item = env.new_string(item)?;
        env.set_object_array_element(&array, at as i32, &item)?;
    }
    Ok(array)
}

/// `object.toString()` as a Rust string.
pub(super) fn text_of(env: &mut JNIEnv<'_>, object: &JObject<'_>) -> Result<String> {
    let text = env
        .call_method(object, "toString", "()Ljava/lang/String;", &[])?
        .l()?;
    let text = JString::from(text);
    Ok(env.get_string(&text)?.into())
}

/// A listener's argument `at`.
pub(super) fn arg<'l>(
    env: &mut JNIEnv<'l>,
    args: &JObjectArray<'_>,
    at: i32,
) -> Result<JObject<'l>> {
    env.get_object_array_element(args, at)
}

/// A listener's boxed `int` argument `at`.
pub(super) fn int_arg(env: &mut JNIEnv<'_>, args: &JObjectArray<'_>, at: i32) -> Result<i32> {
    let boxed = arg(env, args, at)?;
    env.call_method(&boxed, "intValue", "()I", &[])?.i()
}

/// A listener's boxed `boolean` argument `at`.
pub(super) fn bool_arg(env: &mut JNIEnv<'_>, args: &JObjectArray<'_>, at: i32) -> Result<bool> {
    let boxed = arg(env, args, at)?;
    env.call_method(&boxed, "booleanValue", "()Z", &[])?.z()
}

/// Measures `view` at the size it wants and reports it to the layout in
/// dp: its height alone when it `fills` its row's width.
pub(super) fn report_size(
    env: &mut JNIEnv<'_>,
    view: &JObject<'_>,
    context: &ComponentContext,
    fills: bool,
) -> Result<()> {
    let mode = constant(env, "android/view/View$MeasureSpec", "UNSPECIFIED")?;
    let unspecified = env.call_static_method(
        "android/view/View$MeasureSpec",
        "makeMeasureSpec",
        "(II)I",
        &[JValue::Int(0), JValue::Int(mode)],
    )?;
    let spec = unspecified.i()?;
    call(
        env,
        view,
        "measure",
        "(II)V",
        &[JValue::Int(spec), JValue::Int(spec)],
    )?;
    let width = env.call_method(view, "getMeasuredWidth", "()I", &[])?.i()?;
    let height = env
        .call_method(view, "getMeasuredHeight", "()I", &[])?
        .i()?;
    let density = density(env, view)?;
    let width = if fills { 0.0 } else { width as f32 / density };
    context.set_size(width, height as f32 / density);
    Ok(())
}

pub(super) fn density(env: &mut JNIEnv<'_>, view: &JObject<'_>) -> Result<f32> {
    let resources = env
        .call_method(
            view,
            "getResources",
            "()Landroid/content/res/Resources;",
            &[],
        )?
        .l()?;
    let metrics = env
        .call_method(
            &resources,
            "getDisplayMetrics",
            "()Landroid/util/DisplayMetrics;",
            &[],
        )?
        .l()?;
    let density = env.get_field(&metrics, "density", "F")?.f()?;
    Ok(if density > 0.0 { density } else { 1.0 })
}

/// Logs `what` failing with `error`, describing and clearing a pending
/// Java exception so later calls work.
pub(super) fn report_error(env: &mut JNIEnv<'_>, what: &str, error: &nsh::jni::errors::Error) {
    if env.exception_check().unwrap_or(false) {
        let _ = env.exception_describe();
        let _ = env.exception_clear();
    }
    log::warn!("starter-native: {what} failed: {error}");
}
