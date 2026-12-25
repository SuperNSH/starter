//! Applies a component's props to its widget and reports the size the
//! widget then needs.

use std::sync::atomic::Ordering;

use nsh::jni::{
    JNIEnv,
    errors::Result,
    objects::{JObject, JValue},
};

use super::Widget;
use super::control::Control;
use super::jvm::{
    OFF_GREY, STEPS, argb, call, checked_colours, colours, constant, density, report_error,
    string_array, text_of,
};
use super::typeface;

const REGULAR: i32 = 400;
const MEDIUM: i32 = 500;

const TINT_LIST: &str = "(Landroid/content/res/ColorStateList;)V";
const POPUP_MIN_HEIGHT_DP: f32 = 44.0;

impl Control {
    /// Applies every prop to the widget, with its listeners silent, and
    /// reports the size it needs.
    pub(super) fn apply(&mut self, env: &mut JNIEnv<'_>) {
        self.shared.quiet.store(true, Ordering::Relaxed);
        let applied = env.with_local_frame(32, |env| self.apply_props(env));
        self.shared.quiet.store(false, Ordering::Relaxed);
        if let Err(error) = applied {
            report_error(
                env,
                &format!("applying the {:?}'s props", self.widget),
                &error,
            );
        }
    }

    fn apply_props(&mut self, env: &mut JNIEnv<'_>) -> Result<()> {
        let own = self.inner.clone();
        let view = own.as_obj();
        let tint = self.props.tint;
        match self.widget {
            Widget::Switch => {
                set_checked(env, view, self.props.on)?;
                if let Some(tint) = tint {
                    let thumb = checked_colours(env, argb(tint, 255), argb(OFF_GREY, 255))?;
                    call(
                        env,
                        view,
                        "setThumbTintList",
                        TINT_LIST,
                        &[JValue::Object(&thumb)],
                    )?;
                    let track = checked_colours(env, argb(tint, 128), argb(OFF_GREY, 128))?;
                    call(
                        env,
                        view,
                        "setTrackTintList",
                        TINT_LIST,
                        &[JValue::Object(&track)],
                    )?;
                }
            }
            Widget::Checkbox => {
                set_text(env, view, "setText", &self.props.title)?;
                let was = env.call_method(view, "isChecked", "()Z", &[])?.z()?;
                set_checked(env, view, self.props.on)?;
                let retint = self.tinted != tint;
                if let Some(tint) = tint.filter(|_| retint) {
                    let list = checked_colours(env, argb(tint, 255), argb(OFF_GREY, 255))?;
                    call(
                        env,
                        view,
                        "setButtonTintList",
                        TINT_LIST,
                        &[JValue::Object(&list)],
                    )?;
                }
                if retint || was != self.props.on {
                    settle(env, view)?;
                }
            }
            Widget::Button => self.apply_button(env)?,
            Widget::Radio => self.apply_radio(env)?,
            Widget::Popup => self.apply_popup(env)?,
            Widget::Progress => {
                let step = (self.props.value.clamp(0.0, 1.0) * f64::from(STEPS)).round() as i32;
                call(env, view, "setProgress", "(I)V", &[JValue::Int(step)])?;
                if let Some(tint) = tint {
                    let list = colours(env, argb(tint, 255))?;
                    call(
                        env,
                        view,
                        "setProgressTintList",
                        TINT_LIST,
                        &[JValue::Object(&list)],
                    )?;
                }
            }
            Widget::Spinner => {
                if let Some(tint) = tint {
                    let list = colours(env, argb(tint, 255))?;
                    call(
                        env,
                        view,
                        "setIndeterminateTintList",
                        TINT_LIST,
                        &[JValue::Object(&list)],
                    )?;
                }
            }
            Widget::Slider => {
                let (min, max) = (self.props.min, self.props.max);
                *self.shared.range.lock().unwrap_or_else(|e| e.into_inner()) = (min, max);
                let at = if max > min {
                    ((self.props.value - min) / (max - min)).clamp(0.0, 1.0)
                } else {
                    0.0
                };
                let step = (at * f64::from(STEPS)).round() as i32;
                call(env, view, "setProgress", "(I)V", &[JValue::Int(step)])?;
                if let Some(tint) = tint {
                    let list = colours(env, argb(tint, 255))?;
                    call(
                        env,
                        view,
                        "setProgressTintList",
                        TINT_LIST,
                        &[JValue::Object(&list)],
                    )?;
                    call(
                        env,
                        view,
                        "setThumbTintList",
                        TINT_LIST,
                        &[JValue::Object(&list)],
                    )?;
                }
            }
            Widget::Text | Widget::Search => {
                set_text(env, view, "setHint", &self.props.placeholder)?;
                let shown = env
                    .call_method(view, "getText", "()Landroid/text/Editable;", &[])?
                    .l()?;
                if text_of(env, &shown)? != self.props.text {
                    set_text(env, view, "setText", &self.props.text)?;
                    let end = self.props.text.encode_utf16().count() as i32;
                    call(env, view, "setSelection", "(I)V", &[JValue::Int(end)])?;
                }
                if let Some(tint) = tint {
                    let list = colours(env, argb(tint, 255))?;
                    call(
                        env,
                        view,
                        "setBackgroundTintList",
                        TINT_LIST,
                        &[JValue::Object(&list)],
                    )?;
                }
            }
        }
        match self.widget {
            Widget::Button | Widget::Checkbox => typeface::apply(env, view, MEDIUM)?,
            Widget::Text | Widget::Search => typeface::apply(env, view, REGULAR)?,
            _ => {}
        }
        self.tinted = tint;
        let sized = if self.widget.ripple_room() > 0.0 {
            self.frame.as_obj()
        } else {
            view
        };
        super::jvm::report_size(env, sized, &self.context, self.widget.fills_width())
    }

    /// The button's title and look: `filled` (and `glass`) fill it with the
    /// tint, `tinted` washes it with the tint, `gray` with a translucent
    /// grey, `plain` has no background or shadow; all but `filled` colour
    /// the title with the tint.
    fn apply_button(&self, env: &mut JNIEnv<'_>) -> Result<()> {
        let view = self.inner.as_obj();
        set_text(env, view, "setText", &self.props.title)?;
        let Some(own) = &self.defaults else {
            return Ok(());
        };
        let tint = self.props.tint;
        let (fill, title) = match self.props.style.as_str() {
            "gray" => (Some(argb(OFF_GREY, 64)), tint),
            "tinted" => (tint.map(|t| argb(t, 51)), tint),
            "plain" => (None, tint),
            _ => (tint.map(|t| argb(t, 255)), None),
        };
        let none = JObject::null();
        let bare = self.props.style == "plain";
        let (background, animator, elevation) = if bare {
            (&none, &none, 0.0)
        } else {
            (
                own.background.as_obj(),
                own.animator.as_obj(),
                own.elevation,
            )
        };
        call(
            env,
            view,
            "setBackground",
            "(Landroid/graphics/drawable/Drawable;)V",
            &[JValue::Object(background)],
        )?;
        call(
            env,
            view,
            "setStateListAnimator",
            "(Landroid/animation/StateListAnimator;)V",
            &[JValue::Object(animator)],
        )?;
        call(
            env,
            view,
            "setElevation",
            "(F)V",
            &[JValue::Float(elevation)],
        )?;
        if bare {
            call(env, view, "setTranslationZ", "(F)V", &[JValue::Float(0.0)])?;
        } else {
            let fill = match fill {
                Some(color) => colours(env, color)?,
                None => JObject::null(),
            };
            call(
                env,
                view,
                "setBackgroundTintList",
                TINT_LIST,
                &[JValue::Object(&fill)],
            )?;
        }
        match title {
            Some(tint) => call(
                env,
                view,
                "setTextColor",
                "(I)V",
                &[JValue::Int(argb(tint, 255))],
            ),
            None => call(
                env,
                view,
                "setTextColor",
                TINT_LIST,
                &[JValue::Object(own.text_colors.as_obj())],
            ),
        }
    }

    /// Rebuilds the group's radio buttons when its items change, then checks
    /// the one at `selected` (none when it is out of range).
    fn apply_radio(&mut self, env: &mut JNIEnv<'_>) -> Result<()> {
        let view = self.inner.as_obj();
        let rebuilt = self.built.as_ref() != Some(&self.props.items);
        if rebuilt {
            call(env, view, "removeAllViews", "()V", &[])?;
            let android = env
                .call_method(view, "getContext", "()Landroid/content/Context;", &[])?
                .l()?;
            for item in &self.props.items {
                let button = env.new_object(
                    "android/widget/RadioButton",
                    "(Landroid/content/Context;)V",
                    &[JValue::Object(&android)],
                )?;
                let id = env
                    .call_static_method("android/view/View", "generateViewId", "()I", &[])?
                    .i()?;
                call(env, &button, "setId", "(I)V", &[JValue::Int(id)])?;
                set_text(env, &button, "setText", item)?;
                typeface::apply(env, &button, MEDIUM)?;
                call(
                    env,
                    view,
                    "addView",
                    "(Landroid/view/View;)V",
                    &[JValue::Object(&button)],
                )?;
            }
            self.built = Some(self.props.items.clone());
        }
        let retint = rebuilt || self.tinted != self.props.tint;
        let tint = match self.props.tint.filter(|_| retint) {
            Some(tint) => checked_colours(env, argb(tint, 255), argb(OFF_GREY, 255))?,
            None => JObject::null(),
        };
        let mut wanted = -1;
        for at in 0..self.props.items.len() as isize {
            let button = env
                .call_method(
                    view,
                    "getChildAt",
                    "(I)Landroid/view/View;",
                    &[JValue::Int(at as i32)],
                )?
                .l()?;
            if !tint.is_null() {
                call(
                    env,
                    &button,
                    "setButtonTintList",
                    TINT_LIST,
                    &[JValue::Object(&tint)],
                )?;
            }
            if at == self.props.selected {
                wanted = env.call_method(&button, "getId", "()I", &[])?.i()?;
            }
        }
        let shown = env
            .call_method(view, "getCheckedRadioButtonId", "()I", &[])?
            .i()?;
        if wanted != shown {
            if wanted == -1 {
                call(env, view, "clearCheck", "()V", &[])?;
            } else {
                call(env, view, "check", "(I)V", &[JValue::Int(wanted)])?;
            }
        }
        if retint || wanted != shown {
            settle(env, view)?;
        }
        Ok(())
    }

    /// Rebuilds the pop-up's adapter when its items change, then shows the
    /// item at `selected`.
    fn apply_popup(&mut self, env: &mut JNIEnv<'_>) -> Result<()> {
        let view = self.inner.as_obj();
        if self.built.as_ref() != Some(&self.props.items) {
            let item = constant(env, "android/R$layout", "simple_spinner_item")?;
            let row = constant(env, "android/R$layout", "simple_spinner_dropdown_item")?;
            let items = string_array(env, &self.props.items)?;
            let android = env
                .call_method(view, "getContext", "()Landroid/content/Context;", &[])?
                .l()?;
            let adapter = env.new_object(
                "android/widget/ArrayAdapter",
                "(Landroid/content/Context;I[Ljava/lang/Object;)V",
                &[
                    JValue::Object(&android),
                    JValue::Int(item),
                    JValue::Object(&items),
                ],
            )?;
            call(
                env,
                &adapter,
                "setDropDownViewResource",
                "(I)V",
                &[JValue::Int(row)],
            )?;
            call(
                env,
                view,
                "setAdapter",
                "(Landroid/widget/SpinnerAdapter;)V",
                &[JValue::Object(&adapter)],
            )?;
            self.built = Some(self.props.items.clone());
        }
        let least = (POPUP_MIN_HEIGHT_DP * density(env, view)?).round() as i32;
        call(env, view, "setMinimumHeight", "(I)V", &[JValue::Int(least)])?;
        let at = self.props.selected.max(0);
        self.shared.selected.store(at, Ordering::Relaxed);
        if at < self.props.items.len() as isize {
            call(env, view, "setSelection", "(I)V", &[JValue::Int(at as i32)])?;
        }
        if let Some(tint) = self.props.tint {
            let list = colours(env, argb(tint, 255))?;
            call(
                env,
                view,
                "setBackgroundTintList",
                TINT_LIST,
                &[JValue::Object(&list)],
            )?;
        }
        Ok(())
    }
}

/// Calls `setter` (`setText`, `setHint`) with `text` on `view`.
fn set_text(env: &mut JNIEnv<'_>, view: &JObject<'_>, setter: &str, text: &str) -> Result<()> {
    let text = env.new_string(text)?;
    call(
        env,
        view,
        setter,
        "(Ljava/lang/CharSequence;)V",
        &[JValue::Object(&text)],
    )
}

/// Ends `view`'s drawable transitions: tinting a check mark mutates its
/// `AnimatedVectorDrawable`, and a transition started before then never ends.
fn settle(env: &mut JNIEnv<'_>, view: &JObject<'_>) -> Result<()> {
    call(env, view, "jumpDrawablesToCurrentState", "()V", &[])
}

/// Checks or unchecks a `CompoundButton`.
fn set_checked(env: &mut JNIEnv<'_>, view: &JObject<'_>, on: bool) -> Result<()> {
    call(
        env,
        view,
        "setChecked",
        "(Z)V",
        &[JValue::Bool(u8::from(on))],
    )
}
