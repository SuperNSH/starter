import type { Page } from "../../app/pages";
import { ErrorsPage } from "./view";

export const PAGE: Page = {
  key: "errors",
  titleKey: "errors.page_title",
  summaryKey: "errors.summary",
  icon: `<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/><path d="M12 9v4"/><path d="M12 17h.01"/>`,
  symbol: "exclamationmark.triangle",
  frame: "scrolls",
  content: { kind: "plain", component: ErrorsPage },
};

export { ErrorsPage };
