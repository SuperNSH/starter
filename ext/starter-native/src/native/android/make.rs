//! Makes each widget in the theme of the app's appearance and hands it
//! the listeners that report to the app.

use std::sync::Arc;
use std::sync::atomic::Ordering;

use nsh::jni::{
    JNIEnv,
    errors::Result,
    objects::{GlobalRef, JObject, JObjectArray, JValue},
};
use nsh::proxy::{self, Proxy};
use nsh::{ComponentContext, NativeComponent};
use nsh_core::JsonValue;
use serde_json::json;

use super::Widget;
use super::control::{Control, Defaults, Shared};
use super::jvm::{STEPS, arg, bool_arg, call, constant, density, int_arg};
use crate::native::props::Props;

/// A widget's view, its listeners and, for a button, its own look.
pub(super) type Made = (GlobalRef, Vec<Proxy>, Option<Defaults>);

const CONTEXT: &str = "(Landroid/content/Context;)V";

pub(super) fn make(widget: Widget, context: ComponentContext) -> Box<dyn NativeComponent> {
    let made = context.with_env(|env| {
        let android = context.android_context().as_obj();
        let frame = env.new_object(
            "android/widget/FrameLayout",
            CONTEXT,
            &[JValue::Object(android)],
        )?;
        make_ripple_room(env, &frame, widget)?;
        let frame = env.new_global_ref(frame)?;
        let night = system_night(env, android)?;
        let mut control = Control {
            widget,
            inner: frame.clone(),
            frame,
            night,
            context: context.clone(),
            props: Props::new(),
            shared: Arc::new(Shared::default()),
            listeners: Vec::new(),
            defaults: None,
            built: None,
            tinted: None,
        };
        let made = widget_view(env, &control, night)?;
        control.hold(made);
        control.apply(env);
        Ok(control)
    });
    Box::new(
        made.unwrap_or_else(|error| panic!("starter-native: cannot make the {widget:?}: {error}")),
    )
}

/// Pads `frame` by the widget's [`Widget::ripple_room`] and lets the ripple
/// draw into it.
fn make_ripple_room(env: &mut JNIEnv<'_>, frame: &JObject<'_>, widget: Widget) -> Result<()> {
    let room = widget.ripple_room();
    if room == 0.0 {
        return Ok(());
    }
    let side = JValue::Int((room * density(env, frame)?).round() as i32);
    call(
        env,
        frame,
        "setPadding",
        "(IIII)V",
        &[side, side, side, side],
    )?;
    overflow_visible(env, frame)
}

fn overflow_visible(env: &mut JNIEnv<'_>, group: &JObject<'_>) -> Result<()> {
    call(env, group, "setClipChildren", "(Z)V", &[JValue::Bool(0)])?;
    call(env, group, "setClipToPadding", "(Z)V", &[JValue::Bool(0)])
}

/// Whether `android`'s configuration is in night mode (`uiMode`), the
/// system's appearance until the component's `dark` prop says the app's.
fn system_night(env: &mut JNIEnv<'_>, android: &JObject<'_>) -> Result<bool> {
    let resources = env
        .call_method(
            android,
            "getResources",
            "()Landroid/content/res/Resources;",
            &[],
        )?
        .l()?;
    let config = env
        .call_method(
            &resources,
            "getConfiguration",
            "()Landroid/content/res/Configuration;",
            &[],
        )?
        .l()?;
    let mode = env.get_field(&config, "uiMode", "I")?.i()?;
    let class = "android/content/res/Configuration";
    let mask = constant(env, class, "UI_MODE_NIGHT_MASK")?;
    let yes = constant(env, class, "UI_MODE_NIGHT_YES")?;
    Ok(mode & mask == yes)
}

/// Makes `control`'s widget in the platform's dark or light Material theme
/// and puts it in the frame, filling it.
pub(super) fn widget_view(env: &mut JNIEnv<'_>, control: &Control, night: bool) -> Result<Made> {
    let theme = if night {
        "Theme_Material"
    } else {
        "Theme_Material_Light"
    };
    let theme = constant(env, "android/R$style", theme)?;
    let themed = env.new_object(
        "android/view/ContextThemeWrapper",
        "(Landroid/content/Context;I)V",
        &[
            JValue::Object(control.context.android_context().as_obj()),
            JValue::Int(theme),
        ],
    )?;
    let made = build(
        env,
        control.widget,
        &themed,
        &control.context,
        &control.shared,
    )?;
    let fill = constant(env, "android/view/ViewGroup$LayoutParams", "MATCH_PARENT")?;
    let params = env.new_object(
        "android/widget/FrameLayout$LayoutParams",
        "(II)V",
        &[JValue::Int(fill), JValue::Int(fill)],
    )?;
    call(
        env,
        control.frame.as_obj(),
        "addView",
        "(Landroid/view/View;Landroid/view/ViewGroup$LayoutParams;)V",
        &[JValue::Object(made.0.as_obj()), JValue::Object(&params)],
    )?;
    Ok(made)
}

fn build(
    env: &mut JNIEnv<'_>,
    widget: Widget,
    android: &JObject<'_>,
    context: &ComponentContext,
    shared: &Arc<Shared>,
) -> Result<Made> {
    let plain = |env: &mut JNIEnv<'_>, class: &str| -> Result<GlobalRef> {
        let view = env.new_object(class, CONTEXT, &[JValue::Object(android)])?;
        env.new_global_ref(view)
    };
    let view = match widget {
        Widget::Switch => plain(env, "android/widget/Switch")?,
        Widget::Button => plain(env, "android/widget/Button")?,
        Widget::Checkbox => plain(env, "android/widget/CheckBox")?,
        Widget::Radio => plain(env, "android/widget/RadioGroup")?,
        Widget::Slider => plain(env, "android/widget/SeekBar")?,
        Widget::Text | Widget::Search => plain(env, "android/widget/EditText")?,
        Widget::Spinner => {
            let view = plain(env, "android/widget/ProgressBar")?;
            call(
                env,
                view.as_obj(),
                "setIndeterminate",
                "(Z)V",
                &[JValue::Bool(1)],
            )?;
            view
        }
        Widget::Progress => {
            let style = constant(env, "android/R$attr", "progressBarStyleHorizontal")?;
            let view = env.new_object(
                "android/widget/ProgressBar",
                "(Landroid/content/Context;Landroid/util/AttributeSet;I)V",
                &[
                    JValue::Object(android),
                    JValue::Object(&JObject::null()),
                    JValue::Int(style),
                ],
            )?;
            env.new_global_ref(view)?
        }
        Widget::Popup => {
            let mode = constant(env, "android/widget/Spinner", "MODE_DROPDOWN")?;
            let view = env.new_object(
                "android/widget/Spinner",
                "(Landroid/content/Context;I)V",
                &[JValue::Object(android), JValue::Int(mode)],
            )?;
            env.new_global_ref(view)?
        }
    };
    let v = view.as_obj();
    if matches!(widget, Widget::Progress | Widget::Slider) {
        call(env, v, "setMax", "(I)V", &[JValue::Int(STEPS)])?;
    }
    if widget == Widget::Radio {
        overflow_visible(env, v)?;
    }
    let listeners = listen(env, widget, v, context, shared)?;
    let defaults = if widget == Widget::Button {
        call(env, v, "setAllCaps", "(Z)V", &[JValue::Bool(0)])?;
        Some(button_defaults(env, v)?)
    } else {
        None
    };
    Ok((view, listeners, defaults))
}

/// The button's text colours, background, press animator and elevation as
/// its theme made them.
fn button_defaults(env: &mut JNIEnv<'_>, button: &JObject<'_>) -> Result<Defaults> {
    let colors = env
        .call_method(
            button,
            "getTextColors",
            "()Landroid/content/res/ColorStateList;",
            &[],
        )?
        .l()?;
    let background = env
        .call_method(
            button,
            "getBackground",
            "()Landroid/graphics/drawable/Drawable;",
            &[],
        )?
        .l()?;
    let animator = env
        .call_method(
            button,
            "getStateListAnimator",
            "()Landroid/animation/StateListAnimator;",
            &[],
        )?
        .l()?;
    let elevation = env.call_method(button, "getElevation", "()F", &[])?.f()?;
    Ok(Defaults {
        text_colors: env.new_global_ref(colors)?,
        background: env.new_global_ref(background)?,
        animator: env.new_global_ref(animator)?,
        elevation,
    })
}

/// Hands `view` the listeners its widget reports through.
fn listen(
    env: &mut JNIEnv<'_>,
    widget: Widget,
    view: &JObject<'_>,
    context: &ComponentContext,
    shared: &Arc<Shared>,
) -> Result<Vec<Proxy>> {
    let context = context.clone();
    let shared = Arc::clone(shared);
    let quiet = move |shared: &Shared| shared.quiet.load(Ordering::Relaxed);
    let (setter, sig, proxy) = match widget {
        Widget::Switch | Widget::Checkbox => (
            "setOnCheckedChangeListener",
            "(Landroid/widget/CompoundButton$OnCheckedChangeListener;)V",
            proxy::implement(
                env,
                &["android.widget.CompoundButton$OnCheckedChangeListener"],
                move |env, method, args| {
                    if method == "onCheckedChanged" && !quiet(&shared) {
                        let on = bool_arg(env, args, 1)?;
                        context.emit("change", json!({ "on": on }));
                    }
                    Ok(None)
                },
            )?,
        ),
        Widget::Button => (
            "setOnClickListener",
            "(Landroid/view/View$OnClickListener;)V",
            proxy::implement(
                env,
                &["android.view.View$OnClickListener"],
                move |_, method, _| {
                    if method == "onClick" {
                        context.emit("press", JsonValue::Null);
                    }
                    Ok(None)
                },
            )?,
        ),
        Widget::Radio => (
            "setOnCheckedChangeListener",
            "(Landroid/widget/RadioGroup$OnCheckedChangeListener;)V",
            proxy::implement(
                env,
                &["android.widget.RadioGroup$OnCheckedChangeListener"],
                move |env, method, args| {
                    if method == "onCheckedChanged" && !quiet(&shared) {
                        let group = arg(env, args, 0)?;
                        let id = int_arg(env, args, 1)?;
                        let button = env
                            .call_method(
                                &group,
                                "findViewById",
                                "(I)Landroid/view/View;",
                                &[JValue::Int(id)],
                            )?
                            .l()?;
                        let index = env
                            .call_method(
                                &group,
                                "indexOfChild",
                                "(Landroid/view/View;)I",
                                &[JValue::Object(&button)],
                            )?
                            .i()?;
                        if index >= 0 {
                            context.emit("change", json!({ "index": index }));
                        }
                    }
                    Ok(None)
                },
            )?,
        ),
        Widget::Popup => (
            "setOnItemSelectedListener",
            "(Landroid/widget/AdapterView$OnItemSelectedListener;)V",
            proxy::implement(
                env,
                &["android.widget.AdapterView$OnItemSelectedListener"],
                move |env, method, args| {
                    if method == "onItemSelected" {
                        let at = int_arg(env, args, 2)? as isize;
                        if shared.selected.swap(at, Ordering::Relaxed) != at {
                            context.emit("change", json!({ "index": at }));
                        }
                    }
                    Ok(None)
                },
            )?,
        ),
        Widget::Slider => (
            "setOnSeekBarChangeListener",
            "(Landroid/widget/SeekBar$OnSeekBarChangeListener;)V",
            proxy::implement(
                env,
                &["android.widget.SeekBar$OnSeekBarChangeListener"],
                move |env, method, args| {
                    if method == "onProgressChanged" && bool_arg(env, args, 2)? {
                        let step = f64::from(int_arg(env, args, 1)?);
                        let (min, max) = *shared.range.lock().unwrap_or_else(|e| e.into_inner());
                        let value = min + step / f64::from(STEPS) * (max - min);
                        context.emit("change", json!({ "value": value }));
                    }
                    Ok(None)
                },
            )?,
        ),
        Widget::Text | Widget::Search => return listen_text(env, widget, view, context, shared),
        Widget::Progress | Widget::Spinner => return Ok(Vec::new()),
    };
    call(env, view, setter, sig, &[JValue::Object(proxy.as_obj())])?;
    Ok(vec![proxy])
}

/// A text field's watcher, which reports each edit, and its keyboard
/// action, which puts the keyboard away.
fn listen_text(
    env: &mut JNIEnv<'_>,
    widget: Widget,
    view: &JObject<'_>,
    context: ComponentContext,
    shared: Arc<Shared>,
) -> Result<Vec<Proxy>> {
    let editor = "android/view/inputmethod/EditorInfo";
    let action = if widget == Widget::Search {
        constant(env, editor, "IME_ACTION_SEARCH")?
    } else {
        constant(env, editor, "IME_ACTION_DONE")?
    };
    call(env, view, "setSingleLine", "(Z)V", &[JValue::Bool(1)])?;
    call(env, view, "setImeOptions", "(I)V", &[JValue::Int(action)])?;
    let watcher = proxy::implement(
        env,
        &["android.text.TextWatcher"],
        move |env, method, args| {
            if method == "afterTextChanged" && !shared.quiet.load(Ordering::Relaxed) {
                let editable = arg(env, args, 0)?;
                let text = super::jvm::text_of(env, &editable)?;
                context.emit("change", json!({ "text": text }));
            }
            Ok(None)
        },
    )?;
    call(
        env,
        view,
        "addTextChangedListener",
        "(Landroid/text/TextWatcher;)V",
        &[JValue::Object(watcher.as_obj())],
    )?;
    let done = proxy::implement(
        env,
        &["android.widget.TextView$OnEditorActionListener"],
        |env, method, args| {
            if method != "onEditorAction" {
                return Ok(None);
            }
            dismiss_keyboard(env, args)?;
            let handled = env
                .get_static_field("java/lang/Boolean", "TRUE", "Ljava/lang/Boolean;")?
                .l()?;
            Ok(Some(env.new_global_ref(handled)?))
        },
    )?;
    call(
        env,
        view,
        "setOnEditorActionListener",
        "(Landroid/widget/TextView$OnEditorActionListener;)V",
        &[JValue::Object(done.as_obj())],
    )?;
    Ok(vec![watcher, done])
}

/// Clears the focus of the field that sent the action (`args[0]`) and
/// hides the soft keyboard.
fn dismiss_keyboard(env: &mut JNIEnv<'_>, args: &JObjectArray<'_>) -> Result<()> {
    let field = arg(env, args, 0)?;
    call(env, &field, "clearFocus", "()V", &[])?;
    let service = env
        .get_static_field(
            "android/content/Context",
            "INPUT_METHOD_SERVICE",
            "Ljava/lang/String;",
        )?
        .l()?;
    let android = env
        .call_method(&field, "getContext", "()Landroid/content/Context;", &[])?
        .l()?;
    let keyboard = env
        .call_method(
            &android,
            "getSystemService",
            "(Ljava/lang/String;)Ljava/lang/Object;",
            &[JValue::Object(&service)],
        )?
        .l()?;
    let token = env
        .call_method(&field, "getWindowToken", "()Landroid/os/IBinder;", &[])?
        .l()?;
    if !keyboard.is_null() {
        env.call_method(
            &keyboard,
            "hideSoftInputFromWindow",
            "(Landroid/os/IBinder;I)Z",
            &[JValue::Object(&token), JValue::Int(0)],
        )?;
    }
    Ok(())
}
