import { computed, signal, Text, View } from "nsh";
import type { JSX, ReadonlyListSource } from "nsh";
import { List } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { Muted } from "../../ui/Text";
import { quoteRows, sortQuotes, type Quote, type QuoteKey } from "./data";

const ROWS = 3000;
const SORTABLE: QuoteKey[] = ["name", "price", "change"];
const ALL = quoteRows(ROWS);

export function QuotesView(): JSX.Element {
  const key = signal<QuoteKey | null>(null);
  const descending = signal(false);
  const shown = computed(() => (key() === null ? ALL : sortQuotes(ALL, key() as QuoteKey, descending())));
  const source: ReadonlyListSource<Quote> = {
    get length() {
      return shown().length;
    },
    at: (index: number) => shown()[index],
  };
  const press = (column: QuoteKey) => {
    if (key() === column) descending.set(!descending());
    else {
      key.set(column);
      descending.set(false);
    }
  };
  const note = () => {
    const current = key();
    if (current === null) return t("lists.quotes.unsorted", { rows: ROWS });
    const by = current === "name" ? t("lists.quotes.by_name") : current === "price" ? t("lists.quotes.by_price") : t("lists.quotes.by_change");
    return t("lists.quotes.sorted", { rows: ROWS, by, direction: t(descending() ? "lists.quotes.descending" : "lists.quotes.ascending") });
  };
  return (
    <View class="flex-1 gap-2">
      <Muted>{note()}</Muted>
      <View class="flex-row gap-2">
        <Text class="w-24 text-xs font-medium text-foreground">{t("lists.quotes.symbol")}</Text>
        {SORTABLE.map((column) => (
          <Button testID={`sort:${column}`} name={t(column === "name" ? "lists.quotes.name" : column === "price" ? "lists.quotes.price" : "lists.quotes.change")} variant="ghost" size="small" onPress={() => press(column)}>
            {t(column === "name" ? "lists.quotes.name" : column === "price" ? "lists.quotes.price" : "lists.quotes.change")}
          </Button>
        ))}
      </View>
      <List
        class="flex-1"
        testID="quotes-table"
        each={source}
        estimatedItemSize={44}
        keyExtractor={(quote: Quote) => quote.symbol}
      >
        {(quote: () => Quote) => (
          <View class="flex-row gap-2 py-1">
            <Text class="w-24 text-sm text-foreground">{quote().symbol}</Text>
            <Text class="w-48 text-sm text-foreground">{quote().name}</Text>
            <Text class="w-24 text-sm text-foreground">{quote().price.toFixed(2)}</Text>
            <Text class="w-24 text-sm text-foreground">{quote().change.toFixed(2)}</Text>
            <Text class="w-20 text-sm text-foreground">{quote().open ? "●" : "○"}</Text>
          </View>
        )}
      </List>
    </View>
  );
}
