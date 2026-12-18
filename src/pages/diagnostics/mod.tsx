import type { Page } from "../../app/pages";
import { DiagnosticsPage } from "./view";

export const PAGE: Page = {
  key: "diagnostics",
  titleKey: "diagnostics.title",
  summaryKey: "diagnostics.summary",
  icon: `<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>`,
  symbol: "waveform.path.ecg",
  frame: "scrolls",
  content: { kind: "plain", component: DiagnosticsPage },
};

export { DiagnosticsPage };
