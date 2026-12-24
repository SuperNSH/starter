//! Key presses while no view has the focus reach the app's view. Call on the UI thread.

use std::sync::Mutex;

use nsh::jni::{
    JNIEnv,
    errors::Result,
    objects::{GlobalRef, JObject, JValue},
};
use nsh::proxy::{self, Proxy};

use super::jvm::{arg, call, report_error};

static LISTENER: Mutex<Option<(GlobalRef, Proxy)>> = Mutex::new(None);

pub(crate) fn keep_key_focus() {
    let installed = nsh::with_env(|env| {
        if let Some(activity) = nsh::presenting_activity(env)?
            && let Err(error) = listen(env, activity.as_obj())
        {
            report_error(env, "keeping the key focus", &error);
        }
        Ok(())
    });
    if let Err(error) = installed {
        log::warn!("starter-native: keeping the key focus failed: {error}");
    }
}

fn listen(env: &mut JNIEnv<'_>, activity: &JObject<'_>) -> Result<()> {
    let content_id = env.get_static_field("android/R$id", "content", "I")?.i()?;
    let content = env
        .call_method(
            activity,
            "findViewById",
            "(I)Landroid/view/View;",
            &[JValue::Int(content_id)],
        )?
        .l()?;
    let view = env
        .call_method(
            &content,
            "getChildAt",
            "(I)Landroid/view/View;",
            &[JValue::Int(0)],
        )?
        .l()?;
    let mut held = LISTENER.lock().unwrap_or_else(|e| e.into_inner());
    if let Some((listening, _)) = held.as_ref()
        && env.is_same_object(listening.as_obj(), &view)?
    {
        return Ok(());
    }
    let listener = proxy::implement(
        env,
        &["android.view.View$OnUnhandledKeyEventListener"],
        |env, method, args| {
            if method != "onUnhandledKeyEvent" {
                return Ok(None);
            }
            let view = arg(env, args, 0)?;
            let event = arg(env, args, 1)?;
            let taken = take_focus(env, &view, &event)?;
            let boxed = env
                .call_static_method(
                    "java/lang/Boolean",
                    "valueOf",
                    "(Z)Ljava/lang/Boolean;",
                    &[JValue::Bool(taken.into())],
                )?
                .l()?;
            Ok(Some(env.new_global_ref(boxed)?))
        },
    )?;
    call(
        env,
        &view,
        "addOnUnhandledKeyEventListener",
        "(Landroid/view/View$OnUnhandledKeyEventListener;)V",
        &[JValue::Object(listener.as_obj())],
    )?;
    *held = Some((env.new_global_ref(&view)?, listener));
    Ok(())
}

fn take_focus(env: &mut JNIEnv<'_>, view: &JObject<'_>, event: &JObject<'_>) -> Result<bool> {
    let action = env.call_method(event, "getAction", "()I", &[])?.i()?;
    let system = env.call_method(event, "isSystem", "()Z", &[])?.z()?;
    if action != 0 || system {
        return Ok(false);
    }
    let root = env
        .call_method(view, "getRootView", "()Landroid/view/View;", &[])?
        .l()?;
    let focus = env
        .call_method(&root, "findFocus", "()Landroid/view/View;", &[])?
        .l()?;
    if !focus.is_null() || !env.call_method(view, "requestFocus", "()Z", &[])?.z()? {
        return Ok(false);
    }
    env.call_method(
        view,
        "dispatchKeyEvent",
        "(Landroid/view/KeyEvent;)Z",
        &[JValue::Object(event)],
    )?
    .z()
}
