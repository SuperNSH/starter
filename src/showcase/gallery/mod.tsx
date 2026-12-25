import type { Page } from "../../app/pages";
import { toggle } from "../../store/appearance";
import { GalleryGroupPage, groupTitle } from "./group";
import { GallerySharedPage, sharedTitle } from "./shared";
import { GalleryPage } from "./view";

export const PAGE: Page = {
  key: "gallery",
  titleKey: "gallery.page_title",
  summaryKey: "gallery.page_summary",
  icon: `<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>`,
  symbol: "square.grid.2x2",
  action: { testId: "gallery-appearance", labelKey: "gallery.action.appearance", symbol: "circle.lefthalf.filled", run: toggle },
  content: { kind: "plain", component: GalleryPage },
};

export const GROUP: Page = {
  key: "gallery_group",
  titleKey: "gallery.page_title",
  summaryKey: "gallery.page_summary",
  icon: PAGE.icon,
  symbol: PAGE.symbol,
  idTitle: groupTitle,
  content: { kind: "id", component: GalleryGroupPage },
};

export const SHARED: Page = {
  key: "gallery_shared",
  titleKey: "gallery.page_title",
  summaryKey: "gallery.page_summary",
  icon: PAGE.icon,
  symbol: PAGE.symbol,
  idTitle: sharedTitle,
  animation: "shared",
  content: { kind: "id", component: GallerySharedPage },
};

export { GalleryPage };
