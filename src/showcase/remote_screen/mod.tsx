import type { Page } from "../../app/pages";
import { RemoteScreenPage } from "./view";

export const PAGE: Page = {
  key: "remote_screen",
  titleKey: "remote_screen.page_title",
  summaryKey: "remote_screen.page_summary",
  icon: `<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.29 7 12 12l8.71-5M12 22V12"/>`,
  symbol: "shippingbox",
  frame: "scrolls",
  content: { kind: "plain", component: RemoteScreenPage },
};

export { RemoteScreenPage };
