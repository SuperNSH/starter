import { computed, safeArea, signal, Text, token, View } from "nsh";
import type { JSX, ReadonlyListSource } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { PageList } from "../../ui/Layout";
import { Muted } from "../../ui/Text";
import { quoteRows, sortQuotes, type Quote, type QuoteKey } from "./data";
import * as design from "../../ui/Design";

const ROWS = 3000;
const SORTABLE: QuoteKey[] = ["name", "price", "change"];
const ALL = quoteRows(ROWS);

export function QuotesView(props: { header: JSX.Element }): JSX.Element {
  const key = signal<QuoteKey | null>(null);
  const descending = signal(false);
  const shown = computed(() => (key() === null ? ALL : sortQuotes(ALL, key() as QuoteKey, descending())));
  const source = computed((): ReadonlyListSource<Quote> => {
    const rows = shown();
    return { length: rows.length, at: (index: number) => rows[index] };
  });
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
    <PageList
      testID="quotes-table"
      each={source()}
      estimatedItemSize={44}
      keyExtractor={(quote: Quote) => quote.symbol}
      contentStyle={{ paddingLeft: design.demo.list.side + safeArea().left, paddingRight: design.demo.list.side + safeArea().right }}
      header={
        <View class="gap-3">
          {props.header}
          <Muted>{note()}</Muted>
          <View class="flex-row flex-wrap items-center gap-2">
            {SORTABLE.map((column) => (
              <Button testID={`sort:${column}`} name={t(column === "name" ? "lists.quotes.name" : column === "price" ? "lists.quotes.price" : "lists.quotes.change")} variant="ghost" size="small" onPress={() => press(column)}>
                {t(column === "name" ? "lists.quotes.name" : column === "price" ? "lists.quotes.price" : "lists.quotes.change")}
              </Button>
            ))}
          </View>
        </View>
      }
    >
      {(quote: () => Quote) => (
        <View class="flex-row items-center gap-2 py-1">
          <Text class="w-20 text-sm text-foreground">{quote().symbol}</Text>
          <Text class="flex-1 text-sm text-foreground">{quote().name}</Text>
          <Text class="w-14 text-right text-sm text-foreground">{quote().price.toFixed(2)}</Text>
          <Text class="w-14 text-right text-sm text-foreground">{quote().change.toFixed(2)}</Text>
          <View class="w-2">
            <View
              accessible={true}
              accessibilityLabel={quote().open ? t("lists.quotes.open") : t("lists.quotes.closed")}
              style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: token(quote().open ? "primary" : "muted-foreground") }}
            />
          </View>
        </View>
      )}
    </PageList>
  );
}
