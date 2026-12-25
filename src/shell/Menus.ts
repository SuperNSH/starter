import { colorScheme, keymap } from "nsh";
import type { MenuItem } from "nsh/desktop";
import { t } from "nsh/i18n";
import { sidebar, title as routeTitle } from "../app/pages";
import { parse, type Route } from "../app/routes";
import { cycleInterfaceStyle, offersMaterials, PALETTES, palette, setPalette, toggle } from "../store/appearance";
import { CHOICES, appLocale, setAppLocale } from "../store/locale";
import * as nav from "../store/nav";
import { redo, undo } from "../store/undo";
import { actions, run, styles } from "./Commands";
import { toggleSidebarAnimated } from "./Pane";
import { togglePalette } from "./Palette";
import { SETTINGS_KEY, showSettings } from "./SettingsWindow";
import { pageKey, sidebarKey, STYLE_KEY, THEME_KEY } from "./host";

const NUMBERED = 9;
const NOT_TOOLS = ["action:undo", "action:redo", "action:light", "action:dark", "action:next_style"];

export function numberedPages(): [number, Route][] {
  return sidebar().slice(0, NUMBERED).map((route, at) => [at + 1, route]);
}

function currentLocale(): string {
  const code = appLocale();
  return code === "" ? "en" : code;
}

function separator(): MenuItem {
  return { type: "separator" };
}

function goItems(): MenuItem[] {
  const numbered = numberedPages();
  return sidebar().map((route) => {
    const found = numbered.find(([, r]) => r === route);
    const label = found === undefined ? routeTitle(route) : `${routeTitle(route)}  ${keymap.label(pageKey(found[0]))}`;
    return { label, onSelect: () => nav.open(route) };
  });
}

function toolItems(): MenuItem[] {
  return actions()
    .filter((c) => c.id.startsWith("action:") && !NOT_TOOLS.includes(c.id))
    .map((c) => ({ label: c.title, disabled: c.reason !== null, onSelect: () => run(c.id) }));
}

export function menus(): MenuItem[] {
  const dark = colorScheme() === "dark";
  const language = currentLocale();
  const theme = palette();
  const diagnostics = parse(["diagnostics"]);
  return [
    {
      label: t("app.name"),
      submenu: [
        { role: "about" },
        separator(),
        { label: `${t("shell.menu.app.settings")}  ${keymap.label(SETTINGS_KEY)}`, onSelect: showSettings },
        separator(),
        { label: `${t("shell.menu.app.palette")}  ${keymap.label("mod+k")}`, onSelect: togglePalette },
        { label: `${t("shell.command.undo")}  ${keymap.label("mod+z")}`, onSelect: undo },
        { label: `${t("shell.command.redo")}  ${keymap.label("mod+shift+z")}`, onSelect: redo },
        separator(),
        { label: `${t("shell.menu.app.appearance")}  ${keymap.label(THEME_KEY)}`, checked: dark, onSelect: toggle },
        separator(),
        { role: "quit" },
      ],
    },
    {
      label: t("shell.menu.edit"),
      submenu: [
        { role: "undo" },
        { role: "redo" },
        separator(),
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        separator(),
        { role: "selectAll" },
      ],
    },
    {
      label: t("shell.menu.view"),
      submenu: [
        { label: `${t("shell.menu.view.sidebar")}  ${keymap.label(sidebarKey())}`, onSelect: toggleSidebarAnimated },
        separator(),
        {
          label: t("shell.menu.language"),
          submenu: CHOICES.map(([code, name]) => ({ label: name, checked: code === language, onSelect: () => setAppLocale(code) })),
        },
        {
          label: t("shell.menu.style"),
          submenu: [
            ...styles().map((c) => ({ label: c.title, checked: c.checked, disabled: c.reason !== null, onSelect: () => run(c.id) })),
            separator(),
            { label: `${t("shell.command.next_style")}  ${keymap.label(STYLE_KEY)}`, disabled: !offersMaterials(), onSelect: cycleInterfaceStyle },
          ],
        },
        {
          label: t("shell.menu.theme"),
          submenu: PALETTES.map((p) => ({ label: p.name, checked: p.key === theme, onSelect: () => setPalette(p.key) })),
        },
      ],
    },
    { label: t("shell.menu.go"), submenu: goItems() },
    { label: t("shell.menu.tools"), submenu: toolItems() },
    {
      label: t("shell.menu.window"),
      submenu: [
        { role: "minimize" },
        { role: "zoom" },
        { role: "toggleFullScreen" },
        separator(),
        { label: t("shell.menu.diagnostics"), onSelect: () => diagnostics !== null && nav.open(diagnostics) },
      ],
    },
  ];
}
