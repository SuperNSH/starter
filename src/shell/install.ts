import { keymap, platform } from "nsh";
import { Application } from "nsh/desktop";
import { Native } from "starter-native";
import * as appearance from "../store/appearance";
import * as nav from "../store/nav";
import { restoreRail } from "../store/shell";
import * as undo from "../store/undo";
import { installBack } from "./Back";
import { showMainWindow } from "./Chrome";
import { fromLaunch, hasPendingLink, listenForLinks, linkIn, openPendingLink } from "./DeepLink";
import { numberedPages } from "./Menus";
import { toggleSidebarAnimated } from "./Pane";
import { appKeys, pageKey, sidebarKey, STYLE_KEY, THEME_KEY } from "./host";
import { togglePalette } from "./Palette";
import { SETTINGS_KEY, showSettings } from "./SettingsWindow";
import { installShutdown } from "./Shutdown";
import { installTray } from "./Tray";

export { hasPendingLink, listenForLinks, openPendingLink, installTray };

export function installShell(): () => void {
  const shortcuts: [string, () => void][] = [
    ["mod+k", togglePalette],
    [SETTINGS_KEY, showSettings],
    ["mod+z", undo.undo],
    ["mod+shift+z", undo.redo],
    ["mod+y", undo.redo],
    [sidebarKey(), toggleSidebarAnimated],
    [THEME_KEY, appearance.toggle],
    [STYLE_KEY, appearance.cycleInterfaceStyle],
    ...numberedPages().map(([n, route]): [string, () => void] => [pageKey(n), () => nav.open(route)]),
  ];
  const unbind = keymap.bind(Object.fromEntries(shortcuts.flatMap(([keys, handler]) => appKeys(keys).map((key) => [key, () => handler()]))), { scope: "app" });
  if (platform.os === "android") Native.keepKeyFocus?.();
  const link = linkIn(Application.launch().args);
  if (link !== null) fromLaunch(link);
  const stopBack = installBack();
  restoreRail();
  const stopShutdown = installShutdown();
  const stopReopen = Application.on("reopen", showMainWindow);
  return () => {
    unbind();
    stopBack();
    stopShutdown();
    stopReopen();
  };
}
