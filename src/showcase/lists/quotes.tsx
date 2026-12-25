import { computed, signal, View } from "nsh";
import type { JSX } from "nsh";
import type { DataTableColumn, DataTableSort } from "nsh/base";
import { t } from "nsh/i18n";
import { column, DataTableOf } from "../../ui/Table";
import { Muted } from "../../ui/Text";
import { quoteRows, sortQuotes, type Quote, type QuoteKey } from "./data";

const ROWS = 3000;
const ALL = quoteRows(ROWS);

function columns(): DataTableColumn[] {
  return [
    { ...column("symbol", t("lists.quotes.symbol"), 100), sortable: false, fixed: true },
    { ...column("name", t("lists.quotes.name"), 180), grow: 1 },
    { ...column("price", t("lists.quotes.price"), 100), align: "end" },
    { ...column("change", t("lists.quotes.change"), 100), align: "end" },
    { ...column("open", t("lists.quotes.market"), 90), sortable: false },
  ];
}

function cells(quote: Quote): Record<string, string> {
  return {
    symbol: quote.symbol,
    name: quote.name,
    price: quote.price.toFixed(2),
    change: quote.change.toFixed(2),
    open: t(quote.open ? "lists.quotes.open" : "lists.quotes.closed"),
  };
}

function nextSort(current: DataTableSort | null, key: string): DataTableSort | null {
  if (current?.key !== key) return { key, direction: "ascending" };
  return current.direction === "descending" ? null : { key, direction: "descending" };
}

export function QuotesView(): JSX.Element {
  const sort = signal<DataTableSort | null>(null);
  const rows = computed(() => {
    const by = sort();
    return (by === null ? ALL : sortQuotes(ALL, by.key as QuoteKey, by.direction === "descending")).map(cells);
  });
  const pressTitle = (at: number) => {
    const pressed = columns()[at];
    if (pressed?.sortable) sort.set(nextSort(sort(), pressed.key));
  };
  const note = () => {
    const current = sort();
    if (current === null) return t("lists.quotes.unsorted", { rows: ROWS });
    const by = current.key === "name" ? t("lists.quotes.by_name") : current.key === "price" ? t("lists.quotes.by_price") : t("lists.quotes.by_change");
    return t("lists.quotes.sorted", { rows: ROWS, by, direction: t(current.direction === "descending" ? "lists.quotes.descending" : "lists.quotes.ascending") });
  };
  return (
    <View class="flex-1 gap-2">
      <Muted>{note()}</Muted>
      <DataTableOf
        testID="quotes-table"
        accessibilityLabel={t("lists.tab.quotes")}
        class="flex-1"
        columns={columns()}
        data={rows()}
        sort={sort()}
        onSortChange={(e) => sort.set(e.sort)}
        onColumnPress={(e) => pressTitle(e.column)}
      />
    </View>
  );
}
