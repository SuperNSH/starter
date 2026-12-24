import { Image, safeArea, signal, Text, token, View } from "nsh";
import type { JSX, ReadonlyListSource } from "nsh";
import type { ListRef } from "nsh";
import { t } from "nsh/i18n";
import { Button, ChoiceButton } from "../../ui/Button";
import { STAR, STAR_FILLED, svgUri } from "../../ui/Icons";
import { Card, PageList } from "../../ui/Layout";
import { Muted, SectionTitle } from "../../ui/Text";
import * as design from "../../ui/Design";

const CARDS = 2000;
const IDS = Array.from({ length: CARDS }, (_, i) => i + 1);

export function GridView(props: { header: JSX.Element }): JSX.Element {
  const starred = signal<Set<number>>(new Set());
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
      numColumns={3}
      estimatedItemSize={110}
      keyExtractor={(id: number) => String(id)}
      contentStyle={{ paddingLeft: design.demo.list.side + safeArea().left, paddingRight: design.demo.list.side + safeArea().right }}
      ref={(node: ListRef) => {
        list = node;
      }}
      onViewableItemsChange={({ viewableItems }) => {
        if (viewableItems.length === 0) return;
        const ids = viewableItems.map((item) => item.item);
        visible.set({ first: Math.min(...ids), last: Math.max(...ids) });
      }}
      header={
        <View class="gap-3 pb-3">
          {props.header}
          <SectionTitle>{t("lists.grid.title")}</SectionTitle>
          <Muted>{t("lists.grid.note")}</Muted>
          <View class="flex-row flex-wrap items-center gap-2">
            <Muted testID="grid-visible">
              {visible().first > 0 ? t("lists.grid.cards", { first: visible().first, last: visible().last }) : t("lists.grid.no_cards")}
            </Muted>
            <Muted testID="grid-starred">{`${starred().size} ${t("lists.grid.starred")}`}</Muted>
            <ChoiceButton name={t("lists.grid.jump")} selected={false} onPress={() => list?.scrollToIndex({ index: 1499 })}>
              {t("lists.grid.jump")}
            </ChoiceButton>
            <ChoiceButton name={t("lists.grid.top")} selected={false} onPress={() => list?.scrollToIndex({ index: 0 })}>
              {t("lists.grid.top")}
            </ChoiceButton>
          </View>
        </View>
      }
    >
      {(id: () => number) => (
        <View class="p-1">
          <Card class="items-start" style={{ height: 84 + (id() % 4) * 22, padding: 12, gap: 4 }}>
            <Text class="text-sm text-card-foreground">{`Card ${id()}`}</Text>
            <Button name={`Star ${id()}`} variant="ghost" size="small" selected={starred().has(id())} onPress={() => toggle(id())}>
              <Image
                src={svgUri(starred().has(id()) ? STAR_FILLED : STAR)}
                style={{ width: design.demo.icon.row, height: design.demo.icon.row, tintColor: token(starred().has(id()) ? "primary" : "muted-foreground") }}
              />
            </Button>
          </Card>
        </View>
      )}
    </PageList>
  );
}
