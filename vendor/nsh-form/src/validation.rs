use std::future::Future;
use std::pin::Pin;
use std::rc::Rc;

pub type ValidationError = String;

pub(crate) const CAUSE_COUNT: usize = 6;

#[derive(Clone, Copy, Debug, PartialEq, Eq, Hash)]
pub enum ValidationCause {
    Change,
    Blur,
    Submit,
    Mount,
    Server,
    Dynamic,
}

impl ValidationCause {
    const DISPLAY_ORDER: [ValidationCause; CAUSE_COUNT] = [
        ValidationCause::Server,
        ValidationCause::Mount,
        ValidationCause::Change,
        ValidationCause::Blur,
        ValidationCause::Submit,
        ValidationCause::Dynamic,
    ];

    pub(crate) fn index(self) -> usize {
        self as usize
    }
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct ErrorMap {
    slots: [Option<ValidationError>; CAUSE_COUNT],
}

impl ErrorMap {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn with(mut self, cause: ValidationCause, error: impl Into<ValidationError>) -> Self {
        self.set(cause, Some(error.into()));
        self
    }

    pub fn get(&self, cause: ValidationCause) -> Option<&str> {
        self.slots[cause.index()].as_deref()
    }

    pub fn set(&mut self, cause: ValidationCause, error: Option<ValidationError>) {
        self.slots[cause.index()] = error;
    }

    pub fn is_empty(&self) -> bool {
        self.slots.iter().all(Option::is_none)
    }

    pub fn iter(&self) -> impl Iterator<Item = (ValidationCause, &str)> + '_ {
        ValidationCause::DISPLAY_ORDER
            .into_iter()
            .filter_map(move |cause| self.get(cause).map(|error| (cause, error)))
    }

    pub fn messages(&self) -> Vec<ValidationError> {
        let mut out: Vec<ValidationError> = Vec::new();
        for (_, message) in self.iter() {
            if !out.iter().any(|seen| seen == message) {
                out.push(message.to_owned());
            }
        }
        out
    }

    pub(crate) fn first(&self) -> Option<ValidationError> {
        self.iter().next().map(|(_, message)| message.to_owned())
    }

    pub(crate) fn over(&self, base: &ErrorMap) -> ErrorMap {
        let mut out = ErrorMap::default();
        for cause in ValidationCause::DISPLAY_ORDER {
            let message = self.get(cause).or(base.get(cause)).map(str::to_owned);
            out.set(cause, message);
        }
        out
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ValidationTrigger {
    Change,
    Blur,
    Submit,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Default)]
pub enum ValidationLogic {
    #[default]
    Default,
    Revalidate {
        mode: ValidationTrigger,
        mode_after_submission: ValidationTrigger,
    },
}

impl ValidationLogic {
    pub fn revalidate() -> Self {
        Self::Revalidate {
            mode: ValidationTrigger::Submit,
            mode_after_submission: ValidationTrigger::Change,
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub(crate) enum Event {
    Mount,
    Change,
    Blur,
    Submit,
}

impl Event {
    pub(crate) fn of_cause(cause: ValidationCause) -> Event {
        match cause {
            ValidationCause::Change => Event::Change,
            ValidationCause::Blur => Event::Blur,
            ValidationCause::Mount => Event::Mount,
            ValidationCause::Submit | ValidationCause::Server | ValidationCause::Dynamic => {
                Event::Submit
            }
        }
    }

    fn trigger(self) -> Option<ValidationTrigger> {
        match self {
            Event::Change => Some(ValidationTrigger::Change),
            Event::Blur => Some(ValidationTrigger::Blur),
            Event::Submit => Some(ValidationTrigger::Submit),
            Event::Mount => None,
        }
    }
}

pub(crate) fn plan(event: Event, logic: ValidationLogic, attempts: u32) -> Vec<ValidationCause> {
    let mut causes = match event {
        Event::Mount => vec![ValidationCause::Mount],
        Event::Change => vec![ValidationCause::Change, ValidationCause::Server],
        Event::Blur => vec![ValidationCause::Blur, ValidationCause::Server],
        Event::Submit => vec![
            ValidationCause::Change,
            ValidationCause::Blur,
            ValidationCause::Submit,
            ValidationCause::Server,
        ],
    };
    if let ValidationLogic::Revalidate {
        mode,
        mode_after_submission,
    } = logic
    {
        let watched = if attempts == 0 {
            mode
        } else {
            mode_after_submission
        };
        if event == Event::Submit || event.trigger() == Some(watched) {
            causes.push(ValidationCause::Dynamic);
        }
    }
    causes
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct FormValidationResult {
    pub form: Option<String>,
    pub fields: Vec<(String, String)>,
}

impl FormValidationResult {
    pub fn ok() -> Self {
        Self::default()
    }

    pub fn form(message: impl Into<String>) -> Self {
        Self {
            form: Some(message.into()),
            fields: Vec::new(),
        }
    }

    pub fn field(path: impl Into<String>, message: impl Into<String>) -> Self {
        Self {
            form: None,
            fields: vec![(path.into(), message.into())],
        }
    }

    pub fn and_field(mut self, path: impl Into<String>, message: impl Into<String>) -> Self {
        self.fields.push((path.into(), message.into()));
        self
    }

    pub(crate) fn field_message(&self, path: &str) -> Option<&str> {
        self.fields
            .iter()
            .find(|(name, _)| name == path)
            .map(|(_, message)| message.as_str())
    }
}

pub(crate) type Rule<H, T> = Rc<dyn Fn(&T, &H) -> Option<ValidationError>>;
pub(crate) type AsyncRule<T> =
    Rc<dyn Fn(T) -> Pin<Box<dyn Future<Output = Option<ValidationError>>>>>;
pub(crate) type FormRule<H> = Rc<dyn Fn(&H) -> FormValidationResult>;
pub(crate) type AsyncFormRule<H> =
    Rc<dyn Fn(H) -> Pin<Box<dyn Future<Output = FormValidationResult>>>>;
pub(crate) type Job = Pin<Box<dyn Future<Output = Option<ValidationError>>>>;
pub(crate) type FormJob = Pin<Box<dyn Future<Output = FormValidationResult>>>;

pub(crate) fn boxed<T>(
    future: impl Future<Output = T> + 'static,
) -> Pin<Box<dyn Future<Output = T>>> {
    Box::pin(future)
}
