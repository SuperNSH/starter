import { effect, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { currentWindow, Menu } from "nsh/desktop";
import { appLocale } from "../../store/locale";
import { setWindowTitle, toggleMaximize, opensWindows } from "../../ui/Desktop";
import { DropdownMenu, MenuDivider, MenuEntry } from "../../ui/Popups";
import { Body } from "../../ui/Text";
import { Hint, Panel, QuietButton } from "./widgets";

function WindowCard(): JSX.Element {
  const window = currentWindow();
  const picks = signal(0);
  const count = () => picks.update((n) => n + 1);
  effect(() => {
    appLocale();
    Menu.setApplicationMenu([
      { label: t("app.name"), submenu: [{ role: "about" }, { type: "separator" }, { role: "quit" }] },
      {
        label: t("platform.desktop.file"),
        submenu: [
          { label: t("platform.desktop.new_note"), shortcut: "mod+n", onSelect: count },
          { type: "separator" },
          { role: "close" },
        ],
      },
      { label: t("shell.menu.edit"), submenu: [{ role: "cut" }, { role: "copy" }, { role: "paste" }, { type: "separator" }, { role: "selectAll" }] },
      {
        label: t("platform.desktop.help"),
        submenu: [{ label: t("platform.desktop.about"), onSelect: count }],
      },
    ]);
  });
  return (
    <Panel title="platform.desktop.title">
      <View class="flex-col gap-2">
        <View class="flex-row flex-wrap gap-2">
          <QuietButton
            id="platform-desktop-title"
            label="platform.desktop.title_button"
            onPress={() => {
              setWindowTitle(window, `${t("app.name")} — ${t("platform.title")}`);
              count();
            }}
          />
          <DropdownMenu triggerLabel={t("platform.desktop.menu")}>
            <MenuEntry onSelect={count}>{t("platform.desktop.copy_path")}</MenuEntry>
            <MenuDivider />
            <MenuEntry onSelect={count}>{t("platform.desktop.remove")}</MenuEntry>
          </DropdownMenu>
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
        <Body testID="platform-desktop-picks" class="tabular-nums">
          {`${t("platform.desktop.picks")}: ${picks()}`}
        </Body>
        <Hint text="platform.desktop.menu_note" />
      </View>
    </Panel>
  );
}

export function DesktopSection(): JSX.Element {
  return opensWindows() ? (
    <WindowCard />
  ) : (
    <Panel title="platform.desktop.title">
      <Body>{t("platform.desktop.unavailable")}</Body>
    </Panel>
  );
}
