import { Keyboard, View, cleanup, effect, keymap, platform, untracked, type JSX } from "nsh";
import { Dialog } from "nsh/base";
import { Window, type WindowOptions } from "nsh/desktop";
import { t } from "nsh/i18n";
import { page as pageOf } from "../app/pages";
import * as nav from "../store/nav";
import type { Route } from "../app/routes";
import {
  SettingsContained,
  backInSettings,
  closePalette,
  closeSettingsModal,
  closeSettingsWindow,
  openSettingsModal,
  openSettingsWindow,
  setSettingsTarget,
  settingsModalOpen,
  settingsWindowOpen,
} from "../store/shell";
import * as appearance from "../store/appearance";
import { ConfirmHost } from "../ui/Alert";
import { ShellRoot, dialogGround, windowAttributes } from "../ui/Glass";
import { GlassIconButton } from "../ui/GlassButton";
import { CLOSE } from "../ui/Icons";
import { backdrop } from "../ui/Tokens";
import * as design from "../ui/Design";
import { opensWindows } from "../ui/Desktop";
import { desktop } from "./host";
import { GlassPanel } from "../ui/LiquidGlass";
import { ToastHost } from "../ui/Toast";
import { WindowButtons, windowTitleBar } from "../ui/WindowButtons";

export const SETTINGS_KEY = "mod+,";

export function showSettings(): void {
  showSettingsAt("settings");
}

function showSettingsAt(route: Route): void {
  closePalette();
  setSettingsTarget(route);
  if (opensWindows()) {
    if (!settingsWindowOpen()) {
      openSettingsWindow();
      return;
    }
    const window = Window.get("settings");
    window?.show();
    window?.focus();
    return;
  }
  if (settingsModalOpen()) return;
  const current = untracked(nav.current);
  if (current === route || (route === "settings" && nav.isSettings(current))) return;
  if (platform.os === "web" && desktop()) openSettingsModal();
  else {
    Keyboard.dismiss();
    nav.pushOnTop(route);
  }
}

function SettingsContent(): JSX.Element {
  const content = pageOf("settings").content;
  return (
    <SettingsContained.Provider value={true}>
      {content.kind === "plain" ? <content.component /> : <View />}
    </SettingsContained.Provider>
  );
}

function SettingsModal(): JSX.Element {
  const openedOn = untracked(nav.current);
  effect(() => {
    if (nav.current() !== openedOn) closeSettingsModal();
  });
  return (
    <Dialog
      testID="settings-modal"
      backdropTestID="settings-backdrop"
      accessibilityLabel={t("settings.title")}
      animation="fade"
      open
      closeOnEscape={false}
      onCancel={() => {
        if (!backInSettings()) closeSettingsModal();
      }}
      onOpenChange={(event) => {
        if (!event.open) closeSettingsModal();
      }}
      class="flex-1 w-full h-full items-center justify-center p-6"
      style={{ pointerEvents: "box-none" }}
      backdropStyle={{ backgroundColor: backdrop() }}
    >
      <View
        testID="settings-card"
        class="w-full h-full flex-col overflow-hidden rounded-(--radius-overlay) border border-border shadow-overlay text-foreground"
        style={{ ...dialogGround(), maxWidth: design.settings.card.maxWidth, maxHeight: design.settings.card.maxHeight }}
      >
        <GlassPanel surface="dialog" />
        <SettingsContent />
        <View class="absolute" style={{ top: design.settings.closeTop, right: design.space.xl }}>
          <GlassIconButton testID="settings-close" svg={CLOSE} name={t("ui.sheet.close")} onPress={closeSettingsModal} />
        </View>
      </View>
      <ToastHost />
    </Dialog>
  );
}

export function SettingsHost(): JSX.Element {
  nav.setSettingsPresenter(showSettingsAt);
  cleanup(() => nav.setSettingsPresenter(null));
  return (
    <>
      <If when={opensWindows()}>{() => <SettingsWindow />}</If>
      <If when={settingsModalOpen()}>{() => <SettingsModal />}</If>
    </>
  );
}

function placement(): Pick<WindowOptions, "parent" | "defaultPosition"> {
  // why: Windows and Linux always keep a window that has a parent in front of that parent.
  if (platform.os === "macos") return { parent: "main", defaultPosition: "parentCenter" };
  const main = untracked(() => Window.get("main")?.state()?.contentBounds);
  if (!main) return { defaultPosition: "center" };
  const { width, height } = design.settings.window;
  return {
    defaultPosition: {
      x: main.origin.x + (main.size.width - width) / 2,
      y: main.origin.y + (main.size.height - height) / 2,
    },
  };
}

function showPagesOpenedFromSettings(): void {
  let shown = untracked(nav.current);
  effect(() => {
    const route = nav.current();
    if (route === shown) return;
    shown = route;
    if (untracked(settingsWindowOpen)) Window.get("main")?.focus();
  });
}

function backOrCloseWindow(): void {
  if (!backInSettings()) closeSettingsWindow();
}

function SettingsWindowKeys(): JSX.Element {
  keymap.bind("escape", backOrCloseWindow, { scope: "window" });
  return null;
}

function SettingsWindow(): JSX.Element {
  showPagesOpenedFromSettings();
  return (
    <Window
      id="settings"
      open={settingsWindowOpen()}
      onOpenChange={(event) => {
        if (!event.open) closeSettingsWindow();
      }}
      title={t("settings.title")}
      titleBar={windowTitleBar(design.height.titleBar, 0)}
      parent={placement().parent}
      defaultPosition={placement().defaultPosition}
      defaultSize={{ width: design.settings.window.width, height: design.settings.window.height }}
      minSize={{ width: design.settings.window.minWidth, height: design.settings.window.minHeight }}
      transparent={platform.os === "macos" || windowAttributes(appearance.material(), platform.os).transparent}
      backdrop={windowAttributes(appearance.material(), platform.os).backdrop}
      closeOnEscape={false}
    >
      <SettingsWindowKeys />
      <ShellRoot
        material={appearance.material}
        pace={appearance.motionMs}
        tint={() => appearance.tintWithTheme()}
        testID="settings-window"
        class="flex-1 flex-col text-foreground"
      >
        <SettingsContent />
        <WindowButtons bar={design.height.titleBar} inset={0} />
        <ConfirmHost />
        <ToastHost />
      </ShellRoot>
    </Window>
  );
}
