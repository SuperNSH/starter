import { View, platform, token, type JSX } from "nsh";
import { Window } from "nsh/desktop";
import { t } from "nsh/i18n";
import { Native } from "starter-native";
import { page as pageOf } from "../app/pages";
import * as nav from "../store/nav";
import { closeSettingsWindow, openSettingsWindow, settingsWindowOpen } from "../store/shell";
import * as appearance from "../store/appearance";
import { ground, major, useGlass } from "../ui/Glass";
import { desktop } from "./host";

export const SETTINGS_KEY = "mod+,";

export function settingsInWindow(): boolean {
  return desktop() && platform.os !== "web";
}

export function showSettings(): void {
  if (!settingsInWindow()) {
    nav.open("settings");
    return;
  }
  if (!settingsWindowOpen()) {
    openSettingsWindow();
    return;
  }
  const window = Window.get("settings");
  window?.show();
  window?.focus();
}

export function SettingsWindow(): JSX.Element {
  const settingsPage = pageOf("settings");
  const content = settingsPage.content;
  const glass = useGlass();
  const surface = () =>
    ground(token("background"), glass(), platform.os, major(platform.version), appearance.dark(), appearance.tintWithTheme(), Native.windowBlurs());
  return (
    <Window
      id="settings"
      open={settingsWindowOpen()}
      onOpenChange={(event) => {
        if (!event.open) closeSettingsWindow();
      }}
      title={t("settings.title")}
      titleBar={{ style: "hidden", height: 52 }}
      parent="main"
      defaultPosition="parentCenter"
      defaultSize={{ width: 760, height: 580 }}
      minSize={{ width: 640, height: 440 }}
      transparent={platform.os === "macos"}
      backdrop={platform.os === "windows" ? "sidebar" : "none"}
      closeOnEscape
    >
      <View
        testID="settings-window"
        class="flex-1 flex-col text-foreground"
        style={{
          backgroundColor: surface().fill,
          glassEffect: surface().glass ? "regular" : "none",
          glassTintColor: surface().tint ?? undefined,
        }}
        macos={{ backdrop: surface().macosBackdrop ?? undefined }}
      >
        {content.kind === "plain" ? <content.component /> : <View />}
      </View>
    </Window>
  );
}
