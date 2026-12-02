//! The workspace's own state: the filters, the table's sort and page, the
//! order the sheet shows and the forced state preview, as one `Copy` handle
//! the page's parts share.

use std::sync::OnceLock;
use std::time::Duration;

use nsh_core::prelude::*;

use super::model::{self, Filter, Kpi, Order, Range, Sort};

/// Rows per table page.
pub const PAGE_SIZE: usize = 8;

/// The fixture, made once per process: it never changes.
pub fn orders() -> &'static [Order] {
    static ORDERS: OnceLock<Vec<Order>> = OnceLock::new();
    ORDERS.get_or_init(model::fixture)
}

/// The order with `id`.
pub fn order(id: u32) -> Option<&'static Order> {
    orders().iter().find(|o| o.id == id)
}

/// What the page shows instead of data, forced from the preview switches.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Preview {
    #[default]
    Live,
    Loading,
    Empty,
    Error,
}

/// How tall the table's rows are.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Density {
    Compact,
    #[default]
    Comfortable,
}

impl Density {
    pub const ALL: [Density; 2] = [Density::Compact, Density::Comfortable];

    /// A row's least height, in points.
    pub fn row_height(self) -> f32 {
        match self {
            Density::Compact => 32.0,
            Density::Comfortable => 44.0,
        }
    }
}

/// The row a keyboard step lands on: `delta` rows from `cursor` (from the
/// first row when nothing is highlighted), kept inside `len` rows.
pub fn stepped(cursor: Option<usize>, delta: isize, len: usize) -> Option<usize> {
    let last = len.checked_sub(1)?;
    Some(match cursor {
        None if delta < 0 => last,
        None => 0,
        Some(at) => at.saturating_add_signed(delta).min(last),
    })
}

/// The workspace's signals and the figures derived from them.
#[derive(Clone, Copy)]
pub struct Workspace {
    pub range: Signal<Range>,
    /// A [`model::REGIONS`] index as text, `all`, or nothing picked.
    pub region: Signal<Option<SharedString>>,
    /// A [`model::CHANNELS`] index as text, `all`, or nothing picked.
    pub channel: Signal<Option<SharedString>>,
    pub search: Signal<String>,
    pub sort: Signal<Sort>,
    /// The table's page, from 0.
    pub page: Signal<usize>,
    pub selected: Signal<Option<u32>>,
    pub density: Signal<Density>,
    /// The keyboard's highlighted row, as an index into [`Self::rows`].
    pub cursor: Signal<Option<usize>>,
    pub sheet_open: Signal<bool>,
    pub preview: Signal<Preview>,
    /// How many rows the last export copied.
    pub copied: Signal<Option<usize>>,
    /// The page's owner: a reload outlives the error card that asked for it.
    owner: Owner,
    pub filter: Memo<Filter>,
    pub kpis: Memo<Vec<Kpi>>,
    /// The ids of the filtered, sorted rows.
    pub rows: Memo<Vec<u32>>,
}

/// A select's value as an index; `all` and nothing picked are no filter.
fn index_of(value: Option<SharedString>) -> Option<usize> {
    value.and_then(|v| v.parse().ok())
}

impl Workspace {
    /// The workspace's state, owned by the caller.
    pub fn new() -> Self {
        let range = signal(Range::default());
        let region = signal(None::<SharedString>);
        let channel = signal(None::<SharedString>);
        let search = signal(String::new());
        let sort = signal(Sort::default());
        let page = signal(0_usize);
        let cursor = signal(None::<usize>);
        let filter = computed(move || Filter {
            range: range.get(),
            region: index_of(region.get()),
            channel: index_of(channel.get()),
            search: search.get(),
        });
        let kpis = computed(move || filter.with(|f| model::kpis(orders(), f)));
        let rows = computed(move || {
            let sort = sort.get();
            filter.with(|f| {
                model::sorted(orders(), f, sort)
                    .iter()
                    .map(|o| o.id)
                    .collect()
            })
        });
        // A new filter or order starts the table from its first page.
        effect(move || {
            filter.with(|_| ());
            sort.with(|_| ());
            page.set(0);
            cursor.set(None);
        });
        Workspace {
            range,
            region,
            channel,
            search,
            sort,
            page,
            selected: signal(None),
            density: signal(Density::default()),
            cursor,
            sheet_open: signal(false),
            preview: signal(Preview::Live),
            copied: signal(None),
            owner: Owner::current(),
            filter,
            kpis,
            rows,
        }
    }

    /// What the page shows: a forced preview, or empty when nothing matches.
    pub fn shown(&self) -> Preview {
        match self.preview.get() {
            Preview::Live if self.rows.with(|r| r.is_empty()) => Preview::Empty,
            forced => forced,
        }
    }

    /// How many pages the rows fill (at least one).
    pub fn pages(&self) -> usize {
        self.rows.with(|r| r.len().div_ceil(PAGE_SIZE)).max(1)
    }

    /// The ids on the current page.
    pub fn page_rows(&self) -> Vec<u32> {
        let at = self.page.get() * PAGE_SIZE;
        self.rows
            .with(|r| r.iter().skip(at).take(PAGE_SIZE).copied().collect())
    }

    /// Opens the detail sheet on `id`, which the highlight follows.
    pub fn open(&self, id: u32) {
        let at = self
            .rows
            .with_untracked(|r| r.iter().position(|r| *r == id));
        self.cursor.set(at);
        self.selected.set(Some(id));
        self.sheet_open.set(true);
    }

    /// Moves the highlight `delta` rows, turning the page to follow it.
    pub fn step(&self, delta: isize) {
        let len = self.rows.with_untracked(|r| r.len());
        let Some(at) = stepped(self.cursor.get_untracked(), delta, len) else {
            return;
        };
        self.cursor.set(Some(at));
        self.page.set(at / PAGE_SIZE);
    }

    /// The highlighted order's id, if a row is highlighted.
    pub fn highlighted(&self) -> Option<u32> {
        let at = self.cursor.get()?;
        self.rows.with(|r| r.get(at).copied())
    }

    /// Opens the highlighted row's sheet.
    pub fn open_highlighted(&self) {
        if let Some(id) = untracked(|| self.highlighted()) {
            self.open(id);
        }
    }

    /// Back to every order of the range.
    pub fn clear_filters(&self) {
        self.region.set(None);
        self.channel.set(None);
        self.search.set(String::new());
        self.preview.set(Preview::Live);
    }

    /// A reload after a failure: loading for a moment, then the data.
    pub fn retry(&self) {
        let preview = self.preview;
        preview.set(Preview::Loading);
        self.owner.run(|| {
            drop(spawn(async move {
                timer(Duration::from_millis(800)).await;
                preview.set(Preview::Live);
            }))
        });
    }

    /// Copies the filtered rows as CSV to the clipboard.
    pub fn export(&self) {
        let sort = self.sort.get_untracked();
        let rows = self
            .filter
            .with_untracked(|f| model::sorted(orders(), f, sort).len());
        let text = self
            .filter
            .with_untracked(|f| model::csv(&model::sorted(orders(), f, sort)));
        drop(set_clipboard(text));
        self.copied.set(Some(rows));
        crate::ui::toast::notify(rust_i18n::t!("analytics.table.copied", n = rows).to_string());
    }
}

#[cfg(test)]
mod tests {
    use super::stepped;

    #[test]
    fn a_step_starts_at_an_end_and_stays_inside_the_rows() {
        assert_eq!(stepped(None, 1, 5), Some(0));
        assert_eq!(stepped(None, -1, 5), Some(4));
        assert_eq!(stepped(Some(2), 1, 5), Some(3));
        assert_eq!(stepped(Some(4), 1, 5), Some(4));
        assert_eq!(stepped(Some(0), -1, 5), Some(0));
        assert_eq!(stepped(Some(3), 8, 5), Some(4));
        assert_eq!(stepped(Some(1), 0, 0), None);
    }
}
