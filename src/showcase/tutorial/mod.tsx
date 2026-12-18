import type { Page } from "../../app/pages";
import { TutorialPage } from "./view";

export const PAGE: Page = {
  key: "tutorial",
  titleKey: "tutorial.page_title",
  summaryKey: "tutorial.summary",
  icon: `<path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1 .2 2.2 1.5 3.5.7.7 1.3 1.5 1.5 2.5"/><path d="M9 18h6"/><path d="M10 22h4"/>`,
  symbol: "lightbulb",
  frame: "scrolls",
  content: { kind: "plain", component: TutorialPage },
};

export { TutorialPage };
