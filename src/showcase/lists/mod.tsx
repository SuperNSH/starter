import type { Page } from "../../app/pages";
import { ListsPage } from "./view";

export const PAGE: Page = {
  key: "lists",
  titleKey: "lists.page_title",
  summaryKey: "lists.page_summary",
  icon: `<path d="M3 5h.01M3 12h.01M3 19h.01M8 5h13M8 12h13M8 19h13"/>`,
  symbol: "list.bullet",
  frame: "fixed",
  content: { kind: "plain", component: ListsPage },
};

export { ListsPage };
