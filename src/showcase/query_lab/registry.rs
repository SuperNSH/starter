//! The devtools' registry logic: the summary figures of a diagnostics
//! snapshot, and its queries filtered by status and sorted by a column.

use nsh_query::{ClientDiagnostic, QueryDiagnostic, QueryStatus};

/// The column the registry sorts by.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum RegistrySort {
    #[default]
    Key,
    Status,
    /// The oldest data first.
    Age,
    /// The most served first.
    Hits,
}

impl RegistrySort {
    pub const ALL: [RegistrySort; 4] = [Self::Key, Self::Status, Self::Age, Self::Hits];

    /// The string key of the column's button label.
    pub fn label(self) -> &'static str {
        match self {
            Self::Key => "query_lab.sort.key",
            Self::Status => "query_lab.sort.status",
            Self::Age => "query_lab.sort.age",
            Self::Hits => "query_lab.sort.hits",
        }
    }
}

/// The statuses the registry filters by; `None` is every query.
pub const FILTERS: [Option<QueryStatus>; 5] = [
    None,
    Some(QueryStatus::Success),
    Some(QueryStatus::LoadingWithData),
    Some(QueryStatus::Failure),
    Some(QueryStatus::Cancelled),
];

/// The string key of a filter's button label.
pub fn filter_label(filter: Option<QueryStatus>) -> &'static str {
    match filter {
        None => "query_lab.filter.all",
        Some(QueryStatus::Success) => "query_lab.status.success",
        Some(QueryStatus::LoadingEmpty | QueryStatus::LoadingWithData) => "query_lab.loading",
        Some(QueryStatus::Failure) => "query_lab.filter.failed",
        Some(QueryStatus::Cancelled) => "query_lab.status.cancelled",
        Some(QueryStatus::Idle) => "query_lab.status.idle",
    }
}

/// Whether `status` passes `filter`; both loading states count as loading.
fn passes(filter: Option<QueryStatus>, status: QueryStatus) -> bool {
    match filter {
        None => true,
        Some(f) if f.is_loading() => status.is_loading(),
        Some(f) => f == status,
    }
}

/// The queries under `prefix` that pass `filter`, in `sort`'s order (ties
/// by key, so the order is stable as the cache changes).
pub fn registry(
    queries: &[QueryDiagnostic],
    prefix: &str,
    filter: Option<QueryStatus>,
    sort: RegistrySort,
) -> Vec<QueryDiagnostic> {
    let mut rows: Vec<QueryDiagnostic> = queries
        .iter()
        .filter(|q| q.key.starts_with(prefix) && passes(filter, q.status))
        .cloned()
        .collect();
    rows.sort_by(|a, b| {
        let by = match sort {
            RegistrySort::Key => std::cmp::Ordering::Equal,
            RegistrySort::Status => a.status.cmp(&b.status),
            RegistrySort::Age => b
                .cache_age_ms
                .unwrap_or(0)
                .cmp(&a.cache_age_ms.unwrap_or(0)),
            RegistrySort::Hits => b.cache_hits.cmp(&a.cache_hits),
        };
        by.then_with(|| a.key.cmp(&b.key))
    });
    rows
}

/// The dashboard's figures for the keys under `prefix`.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Summary {
    pub queries: usize,
    pub failed: usize,
    /// Queries holding data.
    pub cached: usize,
    pub hits: u64,
    pub retries: u32,
    pub mutations: usize,
}

/// Counts `diagnostics` for the keys under `prefix` (and every mutation).
pub fn summary(diagnostics: &ClientDiagnostic, prefix: &str) -> Summary {
    let mut s = Summary {
        mutations: diagnostics.mutation_count,
        ..Summary::default()
    };
    for q in diagnostics
        .queries
        .iter()
        .filter(|q| q.key.starts_with(prefix))
    {
        s.queries += 1;
        s.failed += usize::from(q.status == QueryStatus::Failure);
        s.cached += usize::from(q.cache_age_ms.is_some());
        s.hits += q.cache_hits;
        s.retries += q.retry_count;
    }
    s
}

#[cfg(test)]
mod tests {
    use super::*;

    fn query(key: &str, status: QueryStatus, age: Option<u64>, hits: u64) -> QueryDiagnostic {
        let mut q = QueryDiagnostic::default();
        q.key = key.to_owned();
        q.status = status;
        q.cache_age_ms = age;
        q.cache_hits = hits;
        q
    }

    fn sample() -> Vec<QueryDiagnostic> {
        vec![
            query("lab::b", QueryStatus::Failure, None, 0),
            query("lab::a", QueryStatus::Success, Some(5_000), 1),
            query("lab::c", QueryStatus::LoadingWithData, Some(9_000), 4),
            query("other::z", QueryStatus::Success, Some(1), 9),
        ]
    }

    fn keys(rows: &[QueryDiagnostic]) -> Vec<&str> {
        rows.iter().map(|q| q.key.as_str()).collect()
    }

    #[test]
    fn the_registry_sorts_by_each_column() {
        let q = sample();
        let sorted = |sort| keys(&registry(&q, "lab::", None, sort)).join(" ");
        assert_eq!(sorted(RegistrySort::Key), "lab::a lab::b lab::c");
        assert_eq!(sorted(RegistrySort::Status), "lab::c lab::a lab::b");
        assert_eq!(sorted(RegistrySort::Age), "lab::c lab::a lab::b");
        assert_eq!(sorted(RegistrySort::Hits), "lab::c lab::a lab::b");
    }

    #[test]
    fn the_filter_keeps_one_status_and_loading_covers_both() {
        let mut q = sample();
        q.push(query("lab::d", QueryStatus::LoadingEmpty, None, 0));
        let only = |f| keys(&registry(&q, "lab::", f, RegistrySort::Key)).join(" ");
        assert_eq!(only(Some(QueryStatus::Failure)), "lab::b");
        assert_eq!(only(Some(QueryStatus::LoadingWithData)), "lab::c lab::d");
        assert_eq!(only(None), "lab::a lab::b lab::c lab::d");
    }

    #[test]
    fn the_summary_counts_the_prefix_only() {
        let mut d = ClientDiagnostic::default();
        d.queries = sample();
        d.mutation_count = 2;
        let s = summary(&d, "lab::");
        assert_eq!((s.queries, s.failed, s.cached, s.hits), (3, 1, 2, 5));
        assert_eq!(s.mutations, 2);
    }
}
