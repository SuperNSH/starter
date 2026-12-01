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
        });
        Workspace {
            range,
            region,
            channel,
            search,
            sort,
            page,
            selected: signal(None),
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

    /// Opens the detail sheet on `id`.
    pub fn open(&self, id: u32) {
        self.selected.set(Some(id));
        self.sheet_open.set(true);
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
        crate::ui::toast::notify(format!("Copied {rows} rows as CSV"));
    }
}
