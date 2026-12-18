import type { Page } from "../../app/pages";
import { AnalyticsPage } from "./view";

export const PAGE: Page = {
  key: "analytics",
  titleKey: "analytics.page_title",
  summaryKey: "analytics.page_summary",
  icon: `<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="m19 9-5 5-4-4-3 3"/>`,
  symbol: "chart.xyaxis.line",
  frame: "scrolls",
  content: { kind: "plain", component: AnalyticsPage },
};

export { AnalyticsPage };
