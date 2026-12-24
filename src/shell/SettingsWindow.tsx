import { Keyboard, View, cleanup, effect, platform, untracked, type JSX } from "nsh";
import { Dialog } from "nsh/base";
import { Window } from "nsh/desktop";
import { t } from "nsh/i18n";
import { page as pageOf } from "../app/pages";
import * as nav from "../store/nav";
import type { Route } from "../app/routes";
import {
  SettingsContained,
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
import { ShellRoot, dialogGround, windowAttributes } from "../ui/Glass";
import { GlassIconButton } from "../ui/GlassButton";
import { CLOSE } from "../ui/Icons";
import { backdrop } from "../ui/Tokens";
import * as design from "../ui/Design";
import { desktop } from "./host";
import { GlassPanel } from "../ui/LiquidGlass";

export const SETTINGS_KEY = "mod+,";

export function settingsInWindow(): boolean {
  return desktop() && platform.os !== "web";
}

export function showSettings(): void {
  showSettingsAt("settings");
}

function showSettingsAt(route: Route): void {
  closePalette();
  setSettingsTarget(route);
  if (settingsInWindow()) {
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
      onOpenChange={(event) => {
        if (!event.open) closeSettingsModal();
      }}
      class="flex-1 w-full h-full items-center justify-center p-6"
      style={{ pointerEvents: "box-none" }}
      backdropStyle={{ backgroundColor: backdrop() }}
    >
      <View
        testID="settings-card"
        class="w-full h-full flex-col overflow-hidden rounded-(--radius-overlay) border border-border shadow-lg text-foreground"
        style={{ ...dialogGround(), maxWidth: design.settings.card.maxWidth, maxHeight: design.settings.card.maxHeight }}
      >
        <GlassPanel surface="dialog" />
        <SettingsContent />
        <View class="absolute" style={{ top: design.settings.close.top, right: design.settings.close.right }}>
          <GlassIconButton testID="settings-close" svg={CLOSE} name={t("ui.sheet.close")} onPress={closeSettingsModal} />
        </View>
      </View>
    </Dialog>
  );
}

export function SettingsHost(): JSX.Element {
  nav.setSettingsPresenter(showSettingsAt);
  cleanup(() => nav.setSettingsPresenter(null));
  return (
    <>
      <If when={settingsInWindow()}>{() => <SettingsWindow />}</If>
      <If when={settingsModalOpen()}>{() => <SettingsModal />}</If>
    </>
  );
}

function SettingsWindow(): JSX.Element {
  return (
    <Window
      id="settings"
      open={settingsWindowOpen()}
      onOpenChange={(event) => {
        if (!event.open) closeSettingsWindow();
      }}
      title={t("settings.title")}
      titleBar={{ style: "hidden", height: design.settings.titleBar }}
      parent="main"
      defaultPosition="parentCenter"
      defaultSize={{ width: design.settings.window.width, height: design.settings.window.height }}
      minSize={{ width: design.settings.window.minWidth, height: design.settings.window.minHeight }}
      transparent={platform.os === "macos" || windowAttributes(appearance.material(), platform.os).transparent}
      backdrop={windowAttributes(appearance.material(), platform.os).backdrop}
      closeOnEscape
    >
      <ShellRoot
        material={appearance.material}
        tint={() => appearance.tintWithTheme()}
        testID="settings-window"
        class="flex-1 flex-col text-foreground"
      >
        <SettingsContent />
      </ShellRoot>
    </Window>
  );
}
