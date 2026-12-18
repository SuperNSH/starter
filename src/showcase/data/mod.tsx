import type { Page } from "../../app/pages";
import { DataPage } from "./view";
import { DataItemPage } from "./item";
import { DataDevtoolsPage } from "./devtools";
import { refreshFeed } from "./state";

export const PAGE: Page = {
  key: "data",
  titleKey: "data.page_title",
  summaryKey: "data.page_summary",
  icon: `<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11"/>`,
  symbol: "tray.full",
  frame: "scrolls",
  action: { testId: "data-refresh", labelKey: "data.action.refresh", symbol: "arrow.clockwise", run: refreshFeed },
  content: { kind: "plain", component: DataPage },
};

export const ITEM: Page = {
  key: "data_item",
  titleKey: "data_item.page_title",
  summaryKey: "data_item.page_summary",
  icon: `<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11"/>`,
  symbol: "tray.full",
  frame: "scrolls",
  content: { kind: "id", component: DataItemPage },
};

export const DEVTOOLS: Page = {
  key: "data_devtools",
  titleKey: "data_devtools.page_title",
  summaryKey: "data_devtools.page_summary",
  icon: `<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5V19A9 3 0 0 0 21 19V5"/><path d="M3 12A9 3 0 0 0 21 12"/>`,
  symbol: "cylinder.split.1x2",
  frame: "scrolls",
  content: { kind: "plain", component: DataDevtoolsPage },
};

export { DataPage, DataItemPage, DataDevtoolsPage };
