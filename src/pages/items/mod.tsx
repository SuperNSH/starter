import type { Page } from "../../app/pages";
import { ItemsPage } from "./view";
import { ItemsDetailPage } from "./detail";

export const PAGE: Page = {
  key: "items",
  titleKey: "items.page_title",
  summaryKey: "items.summary",
  icon: `<path d="M3 5h.01M3 12h.01M3 19h.01M8 5h13M8 12h13M8 19h13"/>`,
  symbol: "list.bullet",
  frame: "scrolls",
  content: { kind: "plain", component: ItemsPage },
};

export const DETAIL: Page = {
  key: "items_detail",
  titleKey: "items_detail.page_title",
  summaryKey: "items_detail.page_summary",
  icon: `<path d="M3 5h.01M3 12h.01M3 19h.01M8 5h13M8 12h13M8 19h13"/>`,
  symbol: "doc.text",
  frame: "scrolls",
  content: { kind: "id", component: ItemsDetailPage },
};

export { ItemsPage, ItemsDetailPage };
