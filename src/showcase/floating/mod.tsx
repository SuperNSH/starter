import type { Page } from "../../app/pages";
import { FloatingPage } from "./view";

export const PAGE: Page = {
  key: "floating",
  titleKey: "floating.page_title",
  summaryKey: "floating.intro",
  icon: `<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M10 4v4"/><path d="M2 8h20"/><path d="M6 4v4"/>`,
  symbol: "macwindow.on.rectangle",
  frame: "scrolls",
  content: { kind: "plain", component: FloatingPage },
};

export { FloatingPage };
