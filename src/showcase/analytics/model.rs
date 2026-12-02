//! The analytics workspace's data: a seeded fixture of orders, the filters
//! over it, and every figure the page shows (KPIs, series, the table's
//! order), as plain functions of the two so tests need no engine.

use chrono::{Days, NaiveDate};

pub use super::format::{cents, delta_label, money, nice_ceiling, points_label, thousands};

/// The regions an order ships to, in the order the page lists them.
pub const REGIONS: [&str; 4] = ["North America", "Europe", "Asia Pacific", "Latin America"];

/// The channels an order comes through, in the order the page lists them.
pub const CHANNELS: [&str; 4] = ["Web", "Mobile", "Partner", "Retail"];

/// The customers of the fixture.
const CUSTOMERS: [&str; 16] = [
    "Acme Corp",
    "Birch & Co",
    "Cobalt Labs",
    "Dune Outfitters",
    "Ember Studio",
    "Fjord Freight",
    "Granite Health",
    "Harbor Books",
    "Indigo Foods",
    "Juniper Bank",
    "Kestrel Air",
    "Lumen Energy",
    "Maple Retail",
    "Nimbus Cloud",
    "Orchid Travel",
    "Pioneer Tools",
];

/// How many days the fixture covers: the longest range and the one before it.
const FIXTURE_DAYS: u32 = 180;

/// The fixture's last day: the "today" every range ends on.
pub fn today() -> NaiveDate {
    NaiveDate::from_ymd_opt(2026, 11, 26).expect("a valid date")
}

/// Where an order stands.
#[derive(Clone, Copy, Debug, PartialEq, Eq, PartialOrd, Ord)]
pub enum Status {
    Paid,
    Pending,
    Refunded,
}

impl Status {
    pub fn label(self) -> &'static str {
        match self {
            Status::Paid => "Paid",
            Status::Pending => "Pending",
            Status::Refunded => "Refunded",
        }
    }
}

/// One order of the fixture.
#[derive(Clone, Debug, PartialEq)]
pub struct Order {
    pub id: u32,
    /// Days before [`today`]: 0 is today.
    pub day: u32,
    pub customer: &'static str,
    /// An index into [`REGIONS`].
    pub region: usize,
    /// An index into [`CHANNELS`].
    pub channel: usize,
    pub cents: u64,
    pub status: Status,
}

impl Order {
    pub fn date(&self) -> NaiveDate {
        today() - Days::new(u64::from(self.day))
    }

    pub fn region_name(&self) -> &'static str {
        REGIONS[self.region]
    }

    pub fn channel_name(&self) -> &'static str {
        CHANNELS[self.channel]
    }
}

/// A small seeded generator (mulberry32): the same fixture on every run.
fn seeded(seed: u32) -> impl FnMut() -> f64 {
    let mut s = seed;
    move || {
        s = s.wrapping_add(0x6d2b_79f5);
        let mut t = s;
        t = (t ^ (t >> 15)).wrapping_mul(t | 1);
        t ^= t.wrapping_add((t ^ (t >> 7)).wrapping_mul(t | 61));
        (t ^ (t >> 14)) as f64 / 4_294_967_296.0
    }
}

/// The fixture: a slowly growing business with weekday peaks, newest first.
pub fn fixture() -> Vec<Order> {
    let mut rand = seeded(2026);
    let mut orders = Vec::new();
    let mut id = 10_000 + FIXTURE_DAYS * 8;
    for day in 0..FIXTURE_DAYS {
        let growth = 1.0 - f64::from(day) / f64::from(FIXTURE_DAYS) * 0.35;
        let weekend = matches!(day % 7, 1 | 2);
        let count = ((3.0 + 6.0 * rand()) * growth * if weekend { 0.6 } else { 1.0 }) as u32 + 1;
        for _ in 0..count {
            let pick = |r: f64, n: usize| ((r * n as f64) as usize).min(n - 1);
            let status = match rand() {
                r if r < 0.07 => Status::Refunded,
                r if r < 0.15 => Status::Pending,
                _ => Status::Paid,
            };
            orders.push(Order {
                id,
                day,
                customer: CUSTOMERS[pick(rand(), CUSTOMERS.len())],
                region: pick(rand() * rand().sqrt(), REGIONS.len()),
                channel: pick(rand(), CHANNELS.len()),
                cents: (2_000.0 + 48_000.0 * rand() * rand() + 4_000.0 * rand()) as u64 * 10,
                status,
            });
            id -= 1;
        }
    }
    orders
}

/// The date range the page looks at.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Range {
    D7,
    #[default]
    D30,
    D90,
}

impl Range {
    pub const ALL: [Range; 3] = [Range::D7, Range::D30, Range::D90];

    pub fn days(self) -> u32 {
        match self {
            Range::D7 => 7,
            Range::D30 => 30,
            Range::D90 => 90,
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            Range::D7 => "7d",
            Range::D30 => "30d",
            Range::D90 => "90d",
        }
    }
}

/// What the page shows: a range, an optional region and channel, a search.
#[derive(Clone, Debug, Default, PartialEq)]
pub struct Filter {
    pub range: Range,
    pub region: Option<usize>,
    pub channel: Option<usize>,
    pub search: String,
}

impl Filter {
    /// Whether `order` is in the segment, ignoring the range.
    fn in_segment(&self, order: &Order) -> bool {
        let query = self.search.trim().to_lowercase();
        self.region.is_none_or(|r| order.region == r)
            && self.channel.is_none_or(|c| order.channel == c)
            && (query.is_empty()
                || order.customer.to_lowercase().contains(&query)
                || order.id.to_string().contains(&query))
    }

    /// The segment's orders in the range, newest first.
    pub fn current<'a>(&self, orders: &'a [Order]) -> Vec<&'a Order> {
        let days = self.range.days();
        orders
            .iter()
            .filter(|o| o.day < days && self.in_segment(o))
            .collect()
    }

    /// The segment's orders in the range just before, for the deltas.
    fn previous<'a>(&self, orders: &'a [Order]) -> Vec<&'a Order> {
        let days = self.range.days();
        orders
            .iter()
            .filter(|o| (days..days * 2).contains(&o.day) && self.in_segment(o))
            .collect()
    }
}

/// Revenue counts paid orders only.
fn revenue(orders: &[&Order]) -> u64 {
    orders
        .iter()
        .filter(|o| o.status == Status::Paid)
        .map(|o| o.cents)
        .sum()
}

/// One figure of the four, for the current range and the one before.
fn figure(kind: usize, orders: &[&Order]) -> f64 {
    let paid = orders.iter().filter(|o| o.status == Status::Paid).count();
    match kind {
        0 => revenue(orders) as f64 / 100.0,
        1 => orders.len() as f64,
        2 if paid > 0 => revenue(orders) as f64 / 100.0 / paid as f64,
        3 if !orders.is_empty() => {
            let refunded = orders.iter().filter(|o| o.status == Status::Refunded);
            refunded.count() as f64 / orders.len() as f64 * 100.0
        }
        _ => 0.0,
    }
}

/// A KPI card's content.
#[derive(Clone, Debug, PartialEq)]
pub struct Kpi {
    pub key: &'static str,
    pub label: &'static str,
    pub value: String,
    /// The change from the range before: in percent, or in percentage
    /// points for a rate; `None` without a base.
    pub delta: Option<f64>,
    /// The delta is in percentage points (the figure is itself a rate).
    pub points: bool,
    /// A rise is bad news (the refund rate).
    pub lower_is_better: bool,
    /// The figure per day across the range, oldest first.
    pub spark: Vec<f64>,
}

const KPI_NAMES: [(&str, &str); 4] = [
    ("revenue", "Revenue"),
    ("orders", "Orders"),
    ("aov", "Average order"),
    ("refunds", "Refund rate"),
];

/// The four KPIs of the filter.
pub fn kpis(orders: &[Order], filter: &Filter) -> Vec<Kpi> {
    let current = filter.current(orders);
    let previous = filter.previous(orders);
    let days = filter.range.days();
    KPI_NAMES
        .iter()
        .enumerate()
        .map(|(kind, (key, label))| {
            let now = figure(kind, &current);
            let before = figure(kind, &previous);
            let spark = (0..days)
                .rev()
                .map(|day| {
                    let on_day: Vec<&Order> =
                        current.iter().copied().filter(|o| o.day == day).collect();
                    figure(kind, &on_day)
                })
                .collect();
            Kpi {
                key,
                label,
                value: match kind {
                    0 | 2 => money(now),
                    1 => thousands(now as u64),
                    _ => format!("{now:.1}%"),
                },
                delta: match kind {
                    3 => (before > 0.0).then_some(now - before),
                    _ => (before > 0.0).then(|| (now - before) / before * 100.0),
                },
                points: kind == 3,
                lower_is_better: kind == 3,
                spark,
            }
        })
        .collect()
}

/// Paid revenue per day across the range, oldest first, in dollars.
pub fn daily_revenue(orders: &[Order], filter: &Filter) -> Vec<f64> {
    let current = filter.current(orders);
    (0..filter.range.days())
        .rev()
        .map(|day| {
            let on_day: Vec<&Order> = current.iter().copied().filter(|o| o.day == day).collect();
            revenue(&on_day) as f64 / 100.0
        })
        .collect()
}

/// Paid revenue per entry of `names`, `pick` telling which an order is.
pub fn split(
    orders: &[Order],
    filter: &Filter,
    names: usize,
    pick: fn(&Order) -> usize,
) -> Vec<f64> {
    let current = filter.current(orders);
    (0..names)
        .map(|at| {
            let part: Vec<&Order> = current.iter().copied().filter(|o| pick(o) == at).collect();
            revenue(&part) as f64 / 100.0
        })
        .collect()
}

/// A column the table sorts by.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum SortKey {
    Order,
    Customer,
    Region,
    Channel,
    Date,
    Amount,
    Status,
}

/// The table's order: a column and a direction.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Sort {
    pub key: SortKey,
    pub ascending: bool,
}

impl Default for Sort {
    fn default() -> Self {
        Sort {
            key: SortKey::Date,
            ascending: false,
        }
    }
}

impl Sort {
    /// The sort after a press on `key`'s header: the other direction on the
    /// same column, ascending on a new one.
    pub fn pressed(self, key: SortKey) -> Sort {
        if self.key == key {
            Sort {
                key,
                ascending: !self.ascending,
            }
        } else {
            Sort {
                key,
                ascending: true,
            }
        }
    }
}

/// The filter's orders in the table's order; ties fall back to the id.
pub fn sorted<'a>(orders: &'a [Order], filter: &Filter, sort: Sort) -> Vec<&'a Order> {
    let mut rows = filter.current(orders);
    rows.sort_by(|a, b| {
        let by = match sort.key {
            SortKey::Order => a.id.cmp(&b.id),
            SortKey::Customer => a.customer.cmp(b.customer),
            SortKey::Region => a.region_name().cmp(b.region_name()),
            SortKey::Channel => a.channel_name().cmp(b.channel_name()),
            SortKey::Date => b.day.cmp(&a.day),
            SortKey::Amount => a.cents.cmp(&b.cents),
            SortKey::Status => a.status.cmp(&b.status),
        }
        .then(a.id.cmp(&b.id));
        if sort.ascending { by } else { by.reverse() }
    });
    rows
}

/// The rows as CSV, a header first; fields with a comma are quoted.
pub fn csv(rows: &[&Order]) -> String {
    let mut out = String::from("order,date,customer,region,channel,amount,status\n");
    for o in rows {
        let quote = |field: &str| {
            if field.contains(',') {
                format!("\"{}\"", field.replace('"', "\"\""))
            } else {
                field.to_owned()
            }
        };
        out.push_str(&format!(
            "{},{},{},{},{},{:.2},{}\n",
            o.id,
            o.date().format("%Y-%m-%d"),
            quote(o.customer),
            quote(o.region_name()),
            o.channel_name(),
            o.cents as f64 / 100.0,
            o.status.label()
        ));
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_refund_rate_changes_in_points_and_falling_is_good() {
        let k = &kpis(&fixture(), &Filter::default())[3];
        assert!(k.points && k.lower_is_better);
        let (now, before) = {
            let f = Filter::default();
            let o = fixture();
            (figure(3, &f.current(&o)), figure(3, &f.previous(&o)))
        };
        assert_eq!(k.delta, Some(now - before));
        let revenue = &kpis(&fixture(), &Filter::default())[0];
        assert!(!revenue.points && !revenue.lower_is_better);
    }

    #[test]
    fn the_fixture_is_the_same_every_time() {
        assert_eq!(fixture(), fixture());
        assert!(fixture().len() > 600);
    }

    #[test]
    fn a_wider_range_holds_more_orders() {
        let orders = fixture();
        let count = |range| {
            let filter = Filter {
                range,
                ..Filter::default()
            };
            filter.current(&orders).len()
        };
        assert!(count(Range::D7) < count(Range::D30));
        assert!(count(Range::D30) < count(Range::D90));
    }

    #[test]
    fn segments_and_search_narrow_the_orders() {
        let orders = fixture();
        let all = Filter::default();
        let europe = Filter {
            region: Some(1),
            ..Filter::default()
        };
        let acme = Filter {
            search: "acme".into(),
            ..Filter::default()
        };
        assert!(europe.current(&orders).iter().all(|o| o.region == 1));
        assert!(
            acme.current(&orders)
                .iter()
                .all(|o| o.customer == "Acme Corp")
        );
        assert!(europe.current(&orders).len() < all.current(&orders).len());
    }

    #[test]
    fn sort_toggles_direction_on_the_same_column() {
        let sort = Sort::default().pressed(SortKey::Amount);
        assert_eq!(
            sort,
            Sort {
                key: SortKey::Amount,
                ascending: true
            }
        );
        assert!(!sort.pressed(SortKey::Amount).ascending);
        let orders = fixture();
        let rows = sorted(&orders, &Filter::default(), sort);
        assert!(rows.windows(2).all(|w| w[0].cents <= w[1].cents));
    }

    #[test]
    fn csv_has_a_header_and_a_line_per_row() {
        let orders = fixture();
        let rows = sorted(&orders, &Filter::default(), Sort::default());
        let text = csv(&rows);
        assert!(text.starts_with("order,date,customer"));
        assert_eq!(text.lines().count(), rows.len() + 1);
    }

    #[test]
    fn kpis_carry_a_spark_per_day() {
        let orders = fixture();
        let filter = Filter::default();
        let kpis = kpis(&orders, &filter);
        assert_eq!(kpis.len(), 4);
        assert!(kpis.iter().all(|k| k.spark.len() == 30));
        assert!(kpis[0].delta.is_some());
    }
}
