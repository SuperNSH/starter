import type { Page } from "../../app/pages";
import { SettingsPage } from "./view";

export const PAGE: Page = {
  key: "settings",
  titleKey: "settings.title",
  summaryKey: "settings.summary",
  icon: `<path d="M20 7h-9M14 17H5"/><circle cx="17" cy="17" r="3"/><circle cx="7" cy="7" r="3"/>`,
  symbol: "gearshape",
  frame: "scrolls",
  content: { kind: "plain", component: SettingsPage },
};

export { SettingsPage };
export { ThemesScreen } from "./themes";
export { ThemeScreen } from "./theme/mod";
