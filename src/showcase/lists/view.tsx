import { safeArea, Scroll, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import { PageBody, pageBottom, PageScroll, pageTop, PageTopRoom } from "../../ui/Layout";
import { PageIntro } from "../../ui/Text";
import { GlassTrack } from "../../ui/Segmented";
import { OrdersView } from "./orders";
import { QuotesView } from "./quotes";
import { TreeView } from "./tree";
import { CalendarView } from "./calendar";
import { GridView } from "./grid";
import { ChatView } from "./chat";
import { CarouselView } from "./carousel";
import { PagerView } from "./pager";
import * as design from "../../ui/Design";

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

function Intro(props: { view: () => string; pick: (key: string) => void; at: number; moved: (x: number) => void }): JSX.Element {
  return (
    <View class="gap-3">
      <PageIntro summary={t("lists.page_summary")} />
      <Scroll horizontal scrollbar={false} testID="lists-tabs" contentOffset={{ x: props.at }} onScroll={(e) => props.moved(e.offset.x)}>
        <GlassTrack
          entries={TABS.map((tab) => ({ label: t(tab.title), testID: `lists-tab-${tab.key}` }))}
          selected={() => TABS.findIndex((tab) => tab.key === props.view())}
          onSelect={(at) => props.pick(TABS[at].key)}
        />
      </Scroll>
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

function Fitted(props: { intro: JSX.Element; children: JSX.Element }): JSX.Element {
  const room = PageTopRoom();
  return (
    <View
      class="flex-1 gap-2"
      style={{
        paddingTop: room() + pageTop(),
        paddingBottom: pageBottom(design.space.md),
        paddingLeft: design.sized(design.space.page) + safeArea().left,
        paddingRight: design.sized(design.space.page) + safeArea().right,
      }}
    >
      {props.intro}
      {props.children}
    </View>
  );
}

export function ListsPage(): JSX.Element {
  const view = signal("orders");
  let tabsAt = 0;
  const intro = (): JSX.Element => <Intro view={view} pick={(key) => view.set(key)} at={tabsAt} moved={(x) => (tabsAt = x)} />;
  return (
    <View class="flex-1">
      {() => {
        switch (view()) {
          case "quotes":
            return <Fitted intro={intro()}><QuotesView /></Fitted>;
          case "grid":
            return <GridView header={intro()} />;
          case "chat":
            return <Fitted intro={intro()}><ChatView /></Fitted>;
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
