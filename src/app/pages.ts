import type { ScreenAnimation } from "nsh/types";
import type { Component } from "nsh";
import { t, type TranslationKey } from "nsh/i18n";
import type { Route } from "./routes";
import { HOME, fromUrl, id as routeId, themeId } from "./routes";
import { PAGE as HOME_PAGE } from "../pages/home/mod";
import { PAGE as ITEMS_PAGE, DETAIL as ITEMS_DETAIL } from "../pages/items/mod";
import { PAGE as SIGN_IN_PAGE } from "../pages/sign_in/mod";
import { PAGE as SETTINGS_PAGE, ThemesScreen, ThemeScreen } from "../pages/settings/mod";
import { PAGE as DIAGNOSTICS_PAGE } from "../pages/diagnostics/mod";
import { PAGE as GALLERY_PAGE, GROUP as GALLERY_GROUP, SHARED as GALLERY_SHARED } from "../showcase/gallery/mod";
import { PAGE as NATIVE_VS_APP_PAGE } from "../showcase/native_vs_app/mod";
import { PAGE as FORMS_PAGE } from "../showcase/forms/mod";
import { PAGE as DATA_PAGE, ITEM as DATA_ITEM, DEVTOOLS as DATA_DEVTOOLS } from "../showcase/data/mod";
import { PAGE as LISTS_PAGE } from "../showcase/lists/mod";
import { PAGE as CANVAS_PAGE } from "../showcase/canvas/mod";
import { PAGE as MOTION_PAGE } from "../showcase/motion/mod";
import { PAGE as OVERLAYS_PAGE } from "../showcase/overlays/mod";
import { PAGE as PLATFORM_PAGE, DEVICE as PLATFORM_DEVICE } from "../showcase/platform/mod";
import { PAGE as REMOTE_SCREEN_PAGE } from "../showcase/remote_screen/mod";
import { PAGE as INFINITE_CANVAS_PAGE } from "../showcase/infinite_canvas/mod";
import { PAGE as MULTIUSER_PAGE } from "../showcase/multiuser/mod";
import { PAGE as SHADERS_PAGE } from "../showcase/shaders/mod";
import { PAGE as IMAGE_EDITOR_PAGE } from "../showcase/image_editor/mod";
import { PAGE as ANALYTICS_PAGE } from "../showcase/analytics/mod";
import { PAGE as MUSIC_PAGE } from "../showcase/music/mod";
import { PAGE as AUDIO_PAGE } from "../showcase/audio/mod";
import { PAGE as AI_CHAT_PAGE } from "../showcase/ai_chat/mod";
import { PAGE as TUTORIAL_PAGE } from "../showcase/tutorial/mod";
import { PAGE as ERRORS_PAGE } from "../showcase/errors/mod";
import { PAGE as QUERY_LAB_PAGE } from "../showcase/query_lab/mod";
import { PAGE as SYSTEM_PAGE } from "../showcase/system/mod";
import { PAGE as FLOATING_PAGE } from "../showcase/floating/mod";

export interface HeaderAction {
  testId: string;
  labelKey: TranslationKey;
  symbol: string;
  run: () => void;
}

export type Content =
  | { kind: "plain"; component: Component<{ id?: number }> }
  | { kind: "id"; component: Component<{ id: number }> };

export interface Page {
  key: string;
  titleKey: TranslationKey;
  summaryKey: TranslationKey;
  icon: string;
  symbol: string;
  action?: HeaderAction | null;
  idTitle?: (id: number) => string;
  animation?: ScreenAnimation;
  content: Content;
}

export interface HomeRow {
  testId: string;
  labelKey: TranslationKey;
  route: Route;
  nav: "push" | "open";
}

const THEMES_PAGE: Page = {
  key: "settings_themes",
  titleKey: "settings_themes.title",
  summaryKey: "settings_themes.summary",
  icon: SETTINGS_PAGE.icon,
  symbol: "paintpalette",
  content: { kind: "plain", component: ThemesScreen },
};

const THEME_PAGE: Page = {
  key: "settings_theme",
  titleKey: "settings_theme.title",
  summaryKey: "settings_theme.summary",
  icon: SETTINGS_PAGE.icon,
  symbol: "paintbrush",
  content: { kind: "plain", component: ThemeScreen },
};

const PAGES: Readonly<Record<string, Page>> = {
  [HOME]: HOME_PAGE,
  items: ITEMS_PAGE,
  sign_in: SIGN_IN_PAGE,
  settings: SETTINGS_PAGE,
  "settings/themes": THEMES_PAGE,
  diagnostics: DIAGNOSTICS_PAGE,
  gallery: GALLERY_PAGE,
  native_vs_app: NATIVE_VS_APP_PAGE,
  forms: FORMS_PAGE,
  data: DATA_PAGE,
  "data/devtools": DATA_DEVTOOLS,
  lists: LISTS_PAGE,
  canvas: CANVAS_PAGE,
  motion: MOTION_PAGE,
  overlays: OVERLAYS_PAGE,
  platform: PLATFORM_PAGE,
  "platform/device": PLATFORM_DEVICE,
  remote_screen: REMOTE_SCREEN_PAGE,
  infinite_canvas: INFINITE_CANVAS_PAGE,
  multiuser: MULTIUSER_PAGE,
  shaders: SHADERS_PAGE,
  image_editor: IMAGE_EDITOR_PAGE,
  analytics: ANALYTICS_PAGE,
  music: MUSIC_PAGE,
  audio: AUDIO_PAGE,
  ai_chat: AI_CHAT_PAGE,
  tutorial: TUTORIAL_PAGE,
  errors: ERRORS_PAGE,
  query_lab: QUERY_LAB_PAGE,
  system: SYSTEM_PAGE,
  floating: FLOATING_PAGE,
};

const ID_PAGES: Readonly<Record<string, Page>> = {
  items: ITEMS_DETAIL,
  "data/item": DATA_ITEM,
  gallery: GALLERY_GROUP,
  "gallery/shared": GALLERY_SHARED,
};

export function page(route: Route): Page {
  if (themeId(route) !== null) return THEME_PAGE;
  if (routeId(route) !== null) return ID_PAGES[route.slice(0, route.lastIndexOf("/"))];
  const found = PAGES[route];
  if (!found) throw new Error(`no page for the route "${route}"`);
  return found;
}

export function pageTitle(page: Page): string {
  return t(page.titleKey);
}

export function pageSummary(page: Page): string {
  return t(page.summaryKey);
}

export function title(route: Route): string {
  const id = routeId(route);
  const found = page(route);
  if (id === null) return pageTitle(found);
  return found.idTitle ? found.idTitle(id) : `${pageTitle(found)} ${id}`;
}

export interface SidebarSection {
  titleKey: TranslationKey | null;
  routes: Route[];
}

export function sidebarSections(): SidebarSection[] {
  return [
    { titleKey: null, routes: [HOME] },
    { titleKey: "home.section.controls", routes: ["gallery", "native_vs_app", "forms", "data", "data/devtools", "lists"] },
    { titleKey: "home.section.graphics", routes: ["canvas", "infinite_canvas", "multiuser", "shaders", "image_editor", "motion"] },
    { titleKey: "home.section.platform", routes: ["overlays", "platform", "platform/device", "remote_screen"] },
    { titleKey: "home.section.apps", routes: ["analytics", "music", "audio", "ai_chat"] },
    { titleKey: "home.section.labs", routes: ["tutorial", "errors", "query_lab", "system", "floating"] },
    { titleKey: "home.section.app", routes: ["items", "settings", "diagnostics"] },
  ];
}

export function sidebar(): Route[] {
  return sidebarSections().flatMap((section) => section.routes);
}

export function tabs(): Route[] {
  return [HOME, "forms", "data", "motion", "items"];
}

export function homeRows(): HomeRow[] {
  const linked = fromUrl("nsh-starter://data/item/7");
  const rows: HomeRow[] = [
    { testId: "page-items_detail", labelKey: "home.row.items_detail", route: "items/3", nav: "push" },
    { testId: "page-sign_in", labelKey: "sign_in.page_title", route: "sign_in", nav: "push" },
    { testId: "page-data_item", labelKey: "home.row.data_item", route: "data/item/3", nav: "push" },
  ];
  if (linked !== null) rows.push({ testId: "page-deep-link", labelKey: "home.row.deep_link", route: linked, nav: "open" });
  return rows;
}
