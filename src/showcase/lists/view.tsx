import { signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { ChoiceButton } from "../../ui/Button";
import { PageBody, PageScroll } from "../../ui/Layout";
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

function Intro(props: { view: () => string; pick: (key: string) => void }): JSX.Element {
  return (
    <View class="gap-3">
      <PageIntro summary={<Text>{t("lists.page_summary")}</Text>} />
      <View class="flex-row flex-wrap gap-2">
        {TABS.map((tab) => (
          <ChoiceButton testID={`lists-tab-${tab.key}`} name={t(tab.title)} selected={props.view() === tab.key} onPress={() => props.pick(tab.key)}>
            {t(tab.title)}
          </ChoiceButton>
        ))}
      </View>
    </View>
  );
}

function Scrolled(props: { intro: JSX.Element; children: JSX.Element }): JSX.Element {
  return (
    <PageScroll top={0}>
      <PageBody>
        {props.intro}
        {props.children}
      </PageBody>
    </PageScroll>
  );
}

export function ListsPage(): JSX.Element {
  const view = signal("orders");
  const intro = (): JSX.Element => <Intro view={view} pick={(key) => view.set(key)} />;
  return (
    <View class="flex-1">
      {() => {
        switch (view()) {
          case "quotes":
            return <QuotesView header={intro()} />;
          case "grid":
            return <GridView header={intro()} />;
          case "chat":
            return <ChatView header={intro()} />;
          case "tree":
            return <Scrolled intro={intro()}><TreeView /></Scrolled>;
          case "calendar":
            return <Scrolled intro={intro()}><CalendarView /></Scrolled>;
          case "carousel":
            return <Scrolled intro={intro()}><CarouselView /></Scrolled>;
          case "pager":
            return <Scrolled intro={intro()}><PagerView /></Scrolled>;
          default:
            return <Scrolled intro={intro()}><OrdersView /></Scrolled>;
        }
      }}
    </View>
  );
}
