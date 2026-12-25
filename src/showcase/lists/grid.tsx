import { Image, safeArea, signal, token, View } from "nsh";
import type { JSX, ReadonlyListSource } from "nsh";
import type { ListRef } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { STAR, STAR_FILLED, svgUri } from "../../ui/Icons";
import { Card, PageList } from "../../ui/Layout";
import { Body, Muted, SectionTitle } from "../../ui/Text";
import * as design from "../../ui/Design";

const CARDS = 2000;
const FEWEST_COLUMNS = 3;
const IDS = Array.from({ length: CARDS }, (_, i) => i + 1);

export function GridView(props: { header: JSX.Element }): JSX.Element {
  const starred = signal<Set<number>>(new Set());
  const columns = signal(FEWEST_COLUMNS);
  const visible = signal({ first: 1, last: 1 });
  let list: ListRef | null = null;
  const source: ReadonlyListSource<number> = {
    get length() {
      return IDS.length;
    },
    at: (index: number) => IDS[index],
  };
  const toggle = (id: number) => {
    const next = new Set(starred());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    starred.set(next);
  };
  return (
    <PageList
      testID="grid"
      each={source}
      numColumns={columns()}
      onLayout={(e) => columns.set(Math.max(FEWEST_COLUMNS, Math.floor(e.bounds.size.width / design.layout.tileMin)))}
      estimatedItemSize={110}
      keyExtractor={(id: number) => String(id)}
      contentStyle={{ paddingLeft: design.sized(design.space.page) - design.space.xs + safeArea().left, paddingRight: design.sized(design.space.page) - design.space.xs + safeArea().right }}
      ref={(node: ListRef) => {
        list = node;
      }}
      onViewableItemsChange={({ viewableItems }) => {
        if (viewableItems.length === 0) return;
        const ids = viewableItems.map((item) => item.item);
        visible.set({ first: Math.min(...ids), last: Math.max(...ids) });
      }}
      header={
        <View class="gap-3 px-1 pb-3">
          {props.header}
          <SectionTitle>{t("lists.grid.title")}</SectionTitle>
          <View class="flex-row flex-wrap items-center gap-2">
            <Muted testID="grid-visible">
              {visible().first > 0 ? t("lists.grid.cards", { first: visible().first, last: visible().last }) : t("lists.grid.no_cards")}
            </Muted>
            <Muted testID="grid-starred">{`${starred().size} ${t("lists.grid.starred")}`}</Muted>
            <Button name={t("lists.grid.jump")} variant="outline" size="small" onPress={() => list?.scrollToIndex({ index: 1499 })}>
              {t("lists.grid.jump")}
            </Button>
            <Button name={t("lists.grid.top")} variant="outline" size="small" onPress={() => list?.scrollToIndex({ index: 0 })}>
              {t("lists.grid.top")}
            </Button>
          </View>
        </View>
      }
    >
      {(id: () => number) => (
        <View class="p-1">
          <Card class="items-start gap-1" style={{ minHeight: 84 + (id() % 4) * 22 }}>
            <Body class="text-card-foreground">{`Card ${id()}`}</Body>
            <Button name={`Star ${id()}`} variant="ghost" size="small" selected={starred().has(id())} onPress={() => toggle(id())}>
              <Image
                src={svgUri(starred().has(id()) ? STAR_FILLED : STAR)}
                style={{ width: design.icon.medium, height: design.icon.medium, tintColor: token(starred().has(id()) ? "primary" : "muted-foreground") }}
              />
            </Button>
          </Card>
        </View>
      )}
    </PageList>
  );
}
