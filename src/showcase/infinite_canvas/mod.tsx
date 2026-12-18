import type { Page } from "../../app/pages";
import { InfiniteCanvasPage } from "./view";

export const PAGE: Page = {
  key: "infinite_canvas",
  titleKey: "infinite_canvas.page_title",
  summaryKey: "infinite_canvas.page_summary",
  icon: `<path d="M12 12c-2-2.67-4-4-6-4a4 4 0 1 0 0 8c2 0 4-1.33 6-4Zm0 0c2 2.67 4 4 6 4a4 4 0 0 0 0-8c-2 0-4 1.33-6 4Z"/>`,
  symbol: "infinity",
  frame: "fixed",
  content: { kind: "plain", component: InfiniteCanvasPage },
};

export { InfiniteCanvasPage };
