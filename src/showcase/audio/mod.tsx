import type { Page } from "../../app/pages";
import { AudioPage } from "./view";

export const PAGE: Page = {
  key: "audio",
  titleKey: "audio.page_title",
  summaryKey: "audio.page_summary",
  icon: `<path d="M2 13a2 2 0 0 0 2-2V7a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0V4a2 2 0 0 1 4 0v13a2 2 0 0 0 4 0v-4a2 2 0 0 1 2-2"/>`,
  symbol: "waveform",
  frame: "scrolls",
  content: { kind: "plain", component: AudioPage },
};

export { AudioPage };
