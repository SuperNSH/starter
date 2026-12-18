import { signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { appLocale } from "../../store/locale";
import { MobileTabBar, tabItem } from "../../ui/TabBar";
import { Hint, Panel } from "./widgets";

export function TabBarCard(): JSX.Element {
  const selected = signal(0);
  return (
    <Panel title="platform.tabbar.title">
      <View class="flex-col gap-2">
        <MobileTabBar items={[tabItem(t("platform.tabbar.one")), tabItem(t("platform.tabbar.two"))]} selected={selected} />
        <Text testID="platform-tabbar-selected" class="text-sm tabular-nums">
          {`${t("platform.tabbar.selected")}: ${selected() === 0 ? t("platform.tabbar.one") : t("platform.tabbar.two")}`}
        </Text>
        <Hint text="platform.tabbar.hint" />
      </View>
    </Panel>
  );
}
