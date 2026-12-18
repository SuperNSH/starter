import { colorScheme, effect, platform, type OS } from "nsh";
import { Application, GlobalShortcut, Tray, type MenuItem } from "nsh/desktop";
import { t } from "nsh/i18n";
import { sidebar, title as routeTitle } from "../app/pages";
import type { Route } from "../app/routes";
import { PALETTES, palette, setPalette, toggle } from "../store/appearance";
import { setStatus } from "../store/hotkey";
import * as nav from "../store/nav";
import { showMainWindow } from "./Chrome";
import { togglePalette } from "./Palette";

export const HOTKEY = "alt+space";

export function trayAppliesTo(os: OS): boolean {
  return os === "windows" || os === "linux";
}

function trayMenu(current: string, dark: boolean): MenuItem[] {
  const go = (route: Route): MenuItem => ({
    label: routeTitle(route),
    onSelect: () => {
      showMainWindow();
      nav.open(route);
    },
  });
  return [
    { label: t("shell.tray.show"), onSelect: showMainWindow },
    {
      label: t("shell.tray.palette"),
      onSelect: () => {
        showMainWindow();
        togglePalette();
      },
    },
    { type: "separator" },
    { label: t("shell.tray.go"), submenu: sidebar().map(go) },
    {
      label: t("shell.tray.palettes"),
      submenu: PALETTES.map((p) => ({ label: p.name, checked: p.key === current, onSelect: () => setPalette(p.key) })),
    },
    { label: t("shell.tray.dark"), checked: dark, onSelect: toggle },
    { type: "separator" },
    { label: t("shell.tray.quit"), onSelect: () => Application.quit() },
  ];
}

export function installTray(): () => void {
  if (!trayAppliesTo(platform.os)) return () => {};
  effect(() => {
    Tray.set({ tooltip: t("app.name"), menu: trayMenu(palette(), colorScheme() === "dark"), onClick: showMainWindow });
  });
  const showAndPalette = () => {
    showMainWindow();
    togglePalette();
  };
  GlobalShortcut.register(HOTKEY, showAndPalette).then((taken) => setStatus(HOTKEY, taken ? "registered" : "refused"));
  return () => {
    Tray.set(null);
    void GlobalShortcut.unregister(HOTKEY);
  };
}
