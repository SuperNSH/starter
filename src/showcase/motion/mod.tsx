import type { Page } from "../../app/pages";
import { MotionPage } from "./view";

export const PAGE: Page = {
  key: "motion",
  titleKey: "motion.page_title",
  summaryKey: "motion.page_summary",
  icon: `<path d="M12.8 19.6A2 2 0 1 0 14 16H2m15.5-8a2.5 2.5 0 1 1 2 4H2m7.8-7.6A2 2 0 1 1 11 8H2"/>`,
  symbol: "wind",
  frame: "scrolls",
  content: { kind: "plain", component: MotionPage },
};

export { MotionPage };
