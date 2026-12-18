import { effect, platform, signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { currentWindow, Menu } from "nsh/desktop";
import { appLocale } from "../../store/locale";
import { menuAction, setWindowTitle, toggleMaximize } from "../../ui/Desktop";
import { Hint, Panel, QuietButton } from "./widgets";

function WindowCard(): JSX.Element {
  const window = currentWindow();
  const picks = signal(0);
  const count = () => picks.update((n) => n + 1);
  effect(() => {
    appLocale();
    Menu.setApplicationMenu([
      {
        label: t("platform.desktop.file"),
        submenu: [
          { label: t("platform.desktop.new_note"), shortcut: "mod+n", onSelect: count },
          { type: "separator" },
          { role: "close" },
        ],
      },
      {
        label: t("platform.desktop.help"),
        submenu: [{ label: t("platform.desktop.about"), onSelect: count }],
      },
    ]);
  });
  return (
    <Panel title="platform.desktop.title">
      <View class="flex-col gap-2">
        <Hint text="platform.desktop.menu_note" />
        <View class="flex-row flex-wrap gap-2">
          <QuietButton
            id="platform-desktop-title"
            label="platform.desktop.title_button"
            onPress={() => {
              setWindowTitle(window, `${t("app.name")} — ${t("platform.title")}`);
              count();
            }}
          />
          <QuietButton
            id="platform-desktop-context"
            label="platform.desktop.context"
            onPress={() => {
              void Menu.popup([
                { label: t("platform.desktop.copy_path") },
                { type: "separator" },
                { label: t("platform.desktop.remove") },
              ]);
              count();
            }}
          />
          <QuietButton
            id="platform-desktop-maximize"
            label="platform.desktop.maximize"
            onPress={() => {
              toggleMaximize(window);
              count();
            }}
          />
          <QuietButton
            id="platform-desktop-frame"
            label="platform.desktop.frame"
            onPress={() => {
              window.setBounds({ size: { width: 480, height: 720 } });
              count();
            }}
          />
        </View>
        <Text testID="platform-desktop-picks" class="text-sm tabular-nums">
          {`${t("platform.desktop.picks")}: ${picks()}`}
        </Text>
      </View>
    </Panel>
  );
}

export function DesktopSection(): JSX.Element {
  return platform.desktop ? (
    <WindowCard />
  ) : (
    <Panel title="platform.desktop.title">
      <Text class="text-sm">{t("platform.desktop.unavailable")}</Text>
    </Panel>
  );
}
