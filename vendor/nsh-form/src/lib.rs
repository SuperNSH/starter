mod array;
mod bind;
mod field;
mod form;
mod listeners;
mod meta;
pub mod rules;
mod schema;
mod validation;

pub use array::FieldArray;
pub use bind::BindField;
pub use field::{Field, FieldValidators};
pub use form::{
    AllErrors, Form, FormDiagnostics, FormOptions, FormSnapshot, FormStateSnapshot, FormValidators,
    SubmitError, SubmitResult, form_options, use_form, use_form_with,
};
pub use gpui_form_core::FieldPath;
pub use listeners::{FieldListeners, FormListeners, Listeners};
pub use meta::FieldMeta;
pub use schema::{AsyncSchema, Schema, SchemaIssue};
pub use validation::{
    ErrorMap, FormValidationResult, ValidationCause, ValidationError, ValidationLogic,
    ValidationTrigger,
};

#[macro_export]
macro_rules! field {
    ($form:expr, $($segment:ident).+) => {
        $form.field(
            &[$(stringify!($segment)),+],
            |values| &values.$($segment).+,
            |values| &mut values.$($segment).+,
        )
    };
}

#[macro_export]
macro_rules! array_field {
    ($form:expr, $($segment:ident).+) => {
        $form.array_field(
            &[$(stringify!($segment)),+],
            |values| &values.$($segment).+,
            |values| &mut values.$($segment).+,
        )
    };
}
