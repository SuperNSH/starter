use nsh_core::element::SharedString;

#[derive(Clone, Debug, PartialEq)]
pub struct AppError {
    pub code: SharedString,
    pub message: SharedString,
    pub detail: Option<SharedString>,
    pub at_ms: f64,
    pub id: u64,
    pub cause: Option<Box<AppError>>,
}

impl AppError {
    pub fn new(code: impl Into<SharedString>, message: impl Into<SharedString>) -> Self {
        Self {
            code: code.into(),
            message: message.into(),
            detail: None,
            at_ms: crate::services::time::now_ms(),
            id: crate::services::id::next_id(),
            cause: None,
        }
    }

    pub fn caused_by(mut self, cause: AppError) -> Self {
        self.cause = Some(Box::new(cause));
        self
    }

    pub fn chain(&self) -> impl Iterator<Item = &AppError> {
        std::iter::successors(Some(self), |e| e.cause.as_deref())
    }

    pub fn detail(mut self, detail: impl Into<SharedString>) -> Self {
        self.detail = Some(detail.into());
        self
    }
}

impl std::fmt::Display for AppError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "{}: {}", self.code, self.message)
    }
}

impl std::error::Error for AppError {
    fn source(&self) -> Option<&(dyn std::error::Error + 'static)> {
        self.cause.as_deref().map(|c| c as _)
    }
}

impl From<String> for AppError {
    fn from(message: String) -> Self {
        Self::new("internal", message)
    }
}

impl From<nsh_core::storage::StorageFull> for AppError {
    fn from(full: nsh_core::storage::StorageFull) -> Self {
        Self::new("storage", "The app's storage is full").detail(full.to_string())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_chain_walks_every_cause_outermost_first() {
        let error = AppError::new("a", "outer")
            .caused_by(AppError::new("b", "middle").caused_by(AppError::new("c", "root")));
        let codes: Vec<_> = error.chain().map(|e| e.code.to_string()).collect();
        assert_eq!(codes, ["a", "b", "c"]);
        assert!(std::error::Error::source(&error).is_some());
    }
}
