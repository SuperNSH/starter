//! A widget as a native component: a frame holding the widget, made in
//! the theme of the app's appearance, its props, and the listeners that
//! report what the person does to it.

use std::sync::Arc;
use std::sync::{
    Mutex,
    atomic::{AtomicBool, AtomicIsize},
};

use nsh::jni::{
    JNIEnv,
    objects::{GlobalRef, JObject, JValue},
};
use nsh::proxy::Proxy;
use nsh::{ComponentContext, NativeComponent};
use nsh_core::JsonValue;

use super::Widget;
use super::jvm::{call, report_error};
use super::make::{Made, widget_view};
use crate::native::props::Props;

/// What the listeners read on the UI thread while the component changes.
pub(super) struct Shared {
    /// True while the component sets the widget's value itself: the
    /// listeners stay silent, since the app already holds that value.
    pub(super) quiet: AtomicBool,
    /// The pop-up's position as the app last set or was told it.
    pub(super) selected: AtomicIsize,
    /// The slider's `min` and `max`.
    pub(super) range: Mutex<(f64, f64)>,
}

impl Default for Shared {
    fn default() -> Self {
        Shared {
            quiet: AtomicBool::new(false),
            selected: AtomicIsize::new(0),
            range: Mutex::new((0.0, 1.0)),
        }
    }
}

/// A button's look as its theme made it, for the styles that keep it.
pub(super) struct Defaults {
    pub(super) text_colors: GlobalRef,
    pub(super) background: GlobalRef,
    pub(super) animator: GlobalRef,
    pub(super) elevation: f32,
}

pub(super) struct Control {
    pub(super) widget: Widget,
    /// The `FrameLayout` NSH lays out, which the widget fills.
    pub(super) frame: GlobalRef,
    /// The widget.
    pub(super) inner: GlobalRef,
    /// Whether the widget was made in the dark theme.
    pub(super) night: bool,
    pub(super) context: ComponentContext,
    pub(super) props: Props,
    pub(super) shared: Arc<Shared>,
    /// The listeners the widget holds, alive as long as it (a text field's
    /// watcher first).
    pub(super) listeners: Vec<Proxy>,
    pub(super) defaults: Option<Defaults>,
    /// The items the radio group or pop-up was last built with.
    pub(super) built: Option<Vec<String>>,
    /// The tint the widget last took.
    pub(super) tinted: Option<[f64; 3]>,
}

impl Control {
    /// Takes a newly made widget into the frame.
    pub(super) fn hold(&mut self, made: Made) {
        let (view, listeners, defaults) = made;
        self.inner = view;
        self.listeners = listeners;
        self.defaults = defaults;
        self.built = None;
        self.tinted = None;
    }

    /// Makes the widget again in the theme of `night` and applies the
    /// props to it: a view's theme is fixed when it is made.
    fn remake(&mut self, env: &mut JNIEnv<'_>, night: bool) {
        self.detach(env);
        let made = env.with_local_frame(16, |env| {
            call(env, self.frame.as_obj(), "removeAllViews", "()V", &[])?;
            widget_view(env, self, night)
        });
        match made {
            Ok(made) => {
                self.night = night;
                self.hold(made);
                self.apply(env);
            }
            Err(error) => report_error(env, "remaking a widget in its theme", &error),
        }
    }

    /// Takes the widget's listeners away and lets their proxies go.
    fn detach(&mut self, env: &mut JNIEnv<'_>) {
        let view = self.inner.as_obj();
        let none = JObject::null();
        let detached = match self.widget {
            Widget::Switch | Widget::Checkbox => call(
                env,
                view,
                "setOnCheckedChangeListener",
                "(Landroid/widget/CompoundButton$OnCheckedChangeListener;)V",
                &[JValue::Object(&none)],
            ),
            Widget::Radio => call(
                env,
                view,
                "setOnCheckedChangeListener",
                "(Landroid/widget/RadioGroup$OnCheckedChangeListener;)V",
                &[JValue::Object(&none)],
            ),
            Widget::Button => call(
                env,
                view,
                "setOnClickListener",
                "(Landroid/view/View$OnClickListener;)V",
                &[JValue::Object(&none)],
            ),
            Widget::Popup => call(
                env,
                view,
                "setOnItemSelectedListener",
                "(Landroid/widget/AdapterView$OnItemSelectedListener;)V",
                &[JValue::Object(&none)],
            ),
            Widget::Slider => call(
                env,
                view,
                "setOnSeekBarChangeListener",
                "(Landroid/widget/SeekBar$OnSeekBarChangeListener;)V",
                &[JValue::Object(&none)],
            ),
            Widget::Text | Widget::Search => {
                let mut result = call(
                    env,
                    view,
                    "setOnEditorActionListener",
                    "(Landroid/widget/TextView$OnEditorActionListener;)V",
                    &[JValue::Object(&none)],
                );
                if let Some(watcher) = self.listeners.first() {
                    result = result.and_then(|()| {
                        call(
                            env,
                            view,
                            "removeTextChangedListener",
                            "(Landroid/text/TextWatcher;)V",
                            &[JValue::Object(watcher.as_obj())],
                        )
                    });
                }
                result
            }
            Widget::Progress | Widget::Spinner => Ok(()),
        };
        if let Err(error) = detached {
            report_error(env, "detaching a widget's listeners", &error);
        }
        self.listeners.clear();
    }
}

impl NativeComponent for Control {
    fn view(&self) -> &GlobalRef {
        &self.frame
    }

    fn set_prop(&mut self, env: &mut JNIEnv<'_>, name: &str, value: Option<&JsonValue>) {
        if name == "dark" {
            if let Some(night) = value.and_then(JsonValue::as_bool)
                && night != self.night
            {
                self.remake(env, night);
            }
            return;
        }
        if self.props.take(name, value) {
            self.apply(env);
        }
    }

    fn destroy(&mut self, env: &mut JNIEnv<'_>) {
        self.detach(env);
    }
}
