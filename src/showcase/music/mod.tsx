import type { Page } from "../../app/pages";
import { MusicPage } from "./view";

export const PAGE: Page = {
  key: "music",
  titleKey: "music.page_title",
  summaryKey: "music.page_summary",
  icon: `<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>`,
  symbol: "music.note",
  frame: "fixed",
  content: { kind: "plain", component: MusicPage },
};

export { MusicPage };
