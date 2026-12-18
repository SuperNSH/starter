import type { Page } from "../../app/pages";
import { SystemPage } from "./view";

export const PAGE: Page = {
  key: "system",
  titleKey: "system.page_title",
  summaryKey: "system.summary",
  icon: `<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>`,
  symbol: "gauge",
  frame: "scrolls",
  content: { kind: "plain", component: SystemPage },
};

export { SystemPage };
