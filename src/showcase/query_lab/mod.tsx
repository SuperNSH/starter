import type { Page } from "../../app/pages";
import { QueryLabPage } from "./view";

export const PAGE: Page = {
  key: "query_lab",
  titleKey: "query_lab.page_title",
  summaryKey: "query_lab.page_summary",
  icon: `<path d="M10 2v7.527a2 2 0 0 1-.211.896L4.72 20.55a1 1 0 0 0 .9 1.45h12.76a1 1 0 0 0 .9-1.45l-5.069-10.127A2 2 0 0 1 14 9.527V2"/><path d="M8.5 2h7"/><path d="M7 16h10"/>`,
  symbol: "flask",
  frame: "scrolls",
  content: { kind: "plain", component: QueryLabPage },
};

export { QueryLabPage };
