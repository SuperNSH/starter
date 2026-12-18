import { signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { ChoiceButton } from "../../ui/Button";
import { PageScroll } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import { OrdersView } from "./orders";
import { QuotesView } from "./quotes";
import { TreeView } from "./tree";
import { CalendarView } from "./calendar";
import { GridView } from "./grid";
import { ChatView } from "./chat";
import { CarouselView } from "./carousel";
import { PagerView } from "./pager";

const TABS: { key: string; title: TranslationKey }[] = [
  { key: "orders", title: "lists.tab.orders" },
  { key: "quotes", title: "lists.tab.quotes" },
  { key: "tree", title: "lists.tab.tree" },
  { key: "calendar", title: "lists.tab.calendar" },
  { key: "grid", title: "lists.tab.grid" },
  { key: "chat", title: "lists.tab.chat" },
  { key: "carousel", title: "lists.tab.carousel" },
  { key: "pager", title: "lists.tab.pager" },
];

export function ListsPage(): JSX.Element {
  const view = signal("orders");
  return (
    <View class="flex-1 gap-3 p-4">
      <PageIntro heading={<Text>{t("lists.page_title")}</Text>} summary={<Text>{t("lists.page_summary")}</Text>} />
      <View class="flex-row flex-wrap gap-2">
        {TABS.map((tab) => (
          <ChoiceButton testID={`lists-tab-${tab.key}`} name={t(tab.title)} selected={view() === tab.key} onPress={() => view.set(tab.key)}>
            {t(tab.title)}
          </ChoiceButton>
        ))}
      </View>
      {() => {
        switch (view()) {
          case "quotes":
            return <QuotesView />;
          case "tree":
            return <TreeView />;
          case "calendar":
            return <CalendarView />;
          case "grid":
            return <GridView />;
          case "chat":
            return <ChatView />;
          case "carousel":
            return <CarouselView />;
          case "pager":
            return <PagerView />;
          default:
            return (
              <PageScroll top={0}>
                <OrdersView />
              </PageScroll>
            );
        }
      }}
    </View>
  );
}
