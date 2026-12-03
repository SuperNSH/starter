use std::rc::Rc;
use std::time::Duration;

pub(crate) type Callback<V> = Rc<dyn Fn(&V)>;

pub struct Listeners<V> {
    pub(crate) on_change: Option<Callback<V>>,
    pub(crate) on_blur: Option<Callback<V>>,
    pub(crate) on_mount: Option<Callback<V>>,
    pub(crate) on_submit: Option<Callback<V>>,
    pub(crate) on_change_debounce: Duration,
}

pub type FieldListeners<T> = Listeners<T>;

pub type FormListeners<H> = Listeners<H>;

impl<V> Default for Listeners<V> {
    fn default() -> Self {
        Self {
            on_change: None,
            on_blur: None,
            on_mount: None,
            on_submit: None,
            on_change_debounce: Duration::ZERO,
        }
    }
}

impl<V> Listeners<V> {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn on_change(mut self, listener: impl Fn(&V) + 'static) -> Self {
        self.on_change = Some(Rc::new(listener));
        self
    }

    pub fn on_blur(mut self, listener: impl Fn(&V) + 'static) -> Self {
        self.on_blur = Some(Rc::new(listener));
        self
    }

    pub fn on_mount(mut self, listener: impl Fn(&V) + 'static) -> Self {
        self.on_mount = Some(Rc::new(listener));
        self
    }

    pub fn on_submit(mut self, listener: impl Fn(&V) + 'static) -> Self {
        self.on_submit = Some(Rc::new(listener));
        self
    }

    pub fn on_change_debounce(mut self, delay: Duration) -> Self {
        self.on_change_debounce = delay;
        self
    }
}
