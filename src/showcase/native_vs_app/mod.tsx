import type { Page } from "../../app/pages";
import { NativeVsAppPage } from "./view";

export const PAGE: Page = {
  key: "native_vs_app",
  titleKey: "native_vs_app.page_title",
  summaryKey: "native_vs_app.page_summary",
  icon: `<path d="M8 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h3M16 3h3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-3M12 20v2M12 14v2M12 8v2M12 2v2"/>`,
  symbol: "rectangle.split.2x1",
  frame: "scrolls",
  content: { kind: "plain", component: NativeVsAppPage },
};

export { NativeVsAppPage };
