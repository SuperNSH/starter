use std::future::Future;
use std::pin::Pin;

use crate::validation::FormValidationResult;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct SchemaIssue {
    pub path: String,
    pub message: String,
}

impl SchemaIssue {
    pub fn form(message: impl Into<String>) -> Self {
        Self {
            path: String::new(),
            message: message.into(),
        }
    }

    pub fn field(path: impl Into<String>, message: impl Into<String>) -> Self {
        Self {
            path: path.into(),
            message: message.into(),
        }
    }
}

pub trait Schema<T> {
    fn check(&self, value: &T) -> Vec<SchemaIssue>;
}

pub trait AsyncSchema<T> {
    fn check(&self, value: T) -> Pin<Box<dyn Future<Output = Vec<SchemaIssue>>>>;
}

pub(crate) fn first_message<T>(schema: &dyn Schema<T>, value: &T) -> Option<String> {
    schema
        .check(value)
        .into_iter()
        .next()
        .map(|issue| issue.message)
}

pub(crate) fn to_result(issues: Vec<SchemaIssue>) -> FormValidationResult {
    let mut result = FormValidationResult::default();
    for issue in issues {
        if issue.path.is_empty() {
            if result.form.is_none() {
                result.form = Some(issue.message);
            }
        } else {
            result.fields.push((issue.path, issue.message));
        }
    }
    result
}
