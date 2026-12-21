import { signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { GEAR, GLOBE } from "../../ui/Icons";
import { MobileTabBar, ThemedTabBar, tabItem } from "../../ui/TabBar";
import { Hint, Panel } from "./widgets";

export function TabBarCard(): JSX.Element {
  const selected = signal(0);
  return (
    <Panel title="platform.tabbar.title">
      <View class="flex-col gap-2">
        <MobileTabBar items={[tabItem(t("platform.tabbar.one"), "globe"), tabItem(t("platform.tabbar.two"), "gearshape")]} selected={selected} />
        <ThemedTabBar
          testID="platform-tabbar-themed"
          selected={selected}
          tabs={[
            { label: t("platform.tabbar.one"), svg: GLOBE, testId: "platform-tabbar-themed-one" },
            { label: t("platform.tabbar.two"), svg: GEAR, testId: "platform-tabbar-themed-two" },
          ]}
        />
        <Text testID="platform-tabbar-selected" class="text-sm tabular-nums">
          {`${t("platform.tabbar.selected")}: ${selected() === 0 ? t("platform.tabbar.one") : t("platform.tabbar.two")}`}
        </Text>
        <Hint text="platform.tabbar.hint" />
      </View>
    </Panel>
  );
}
