//! The android.widget views behind the components on Android, made and
//! driven over JNI, with their listeners implemented in Rust.

mod apply;
mod control;
mod jvm;
mod keys;
mod make;
mod typeface;

use std::rc::Rc;

use nsh::{ComponentContext, Components};

pub(crate) use keys::keep_key_focus;

use crate::native::props::{KINDS, Kind};
use crate::native::{NATIVE_BUTTON, NATIVE_SWITCH};

/// The widget a component is drawn with.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
enum Widget {
    Switch,
    Button,
    Checkbox,
    Radio,
    Popup,
    Progress,
    Spinner,
    Slider,
    Text,
    Search,
}

impl Widget {
    /// The widget serving kit control `kind`, if Android has one here.
    fn of(kind: Kind) -> Option<Self> {
        Some(match kind {
            Kind::Checkbox => Widget::Checkbox,
            Kind::Radio => Widget::Radio,
            Kind::Popup => Widget::Popup,
            Kind::Progress => Widget::Progress,
            Kind::Spinner => Widget::Spinner,
            Kind::Slider => Widget::Slider,
            Kind::Text => Widget::Text,
            Kind::Search => Widget::Search,
            _ => return None,
        })
    }

    /// The room in dp around the widget that its touch ripple spreads into.
    fn ripple_room(self) -> f32 {
        match self {
            Widget::Switch | Widget::Checkbox | Widget::Radio => 8.0,
            _ => 0.0,
        }
    }

    /// Whether the component's style gives it its row's width, so only its
    /// height is reported.
    fn fills_width(self) -> bool {
        matches!(
            self,
            Widget::Progress | Widget::Slider | Widget::Text | Widget::Search
        )
    }
}

/// Registers every view the Android components use.
pub fn register(components: &Components) {
    let kit = KINDS
        .iter()
        .filter_map(|(name, kind)| Some((*name, Widget::of(*kind)?)));
    let all = [
        (NATIVE_SWITCH, Widget::Switch),
        (NATIVE_BUTTON, Widget::Button),
    ]
    .into_iter()
    .chain(kit);
    for (name, widget) in all {
        components.register(
            name,
            Rc::new(move |context: ComponentContext| make::make(widget, context)),
        );
    }
}
