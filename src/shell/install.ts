import { keymap } from "nsh";
import { Application } from "nsh/desktop";
import * as nav from "../store/nav";
import { restoreRail } from "../store/shell";
import * as undo from "../store/undo";
import { installBack } from "./Back";
import { showMainWindow } from "./Chrome";
import { fromLaunch, hasPendingLink, listenForLinks, linkIn, openPendingLink } from "./DeepLink";
import { numberedPages } from "./Menus";
import { toggleSidebarAnimated } from "./Pane";
import { pageKey, sidebarKey } from "./host";
import { togglePalette } from "./Palette";
import { SETTINGS_KEY, showSettings } from "./SettingsWindow";
import { installShutdown } from "./Shutdown";
import { installTray } from "./Tray";

export { hasPendingLink, listenForLinks, openPendingLink, installTray };

export function installShell(): () => void {
  const unbind = keymap.bind({
    "mod+k": () => togglePalette(),
    [SETTINGS_KEY]: () => showSettings(),
    "mod+z": () => undo.undo(),
    "mod+shift+z": () => undo.redo(),
    "mod+y": () => undo.redo(),
    [sidebarKey()]: () => toggleSidebarAnimated(),
    ...Object.fromEntries(numberedPages().map(([n, route]) => [pageKey(n), () => nav.open(route)])),
  });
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
