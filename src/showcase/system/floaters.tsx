import { platform, signal, Text, token, View } from "nsh";
import type { JSX } from "nsh";
import { Window } from "nsh/desktop";
import { t } from "nsh/i18n";
import { MenuBarChart, Native, NotchFloater } from "starter-native";
import { SwitchRow } from "../../ui/Controls";
import { Muted } from "../../ui/Text";
import { withAlpha } from "../../ui/Tokens";
import { digital } from "./clock";
import type { SystemModel } from "./state";

function NotchRow(): JSX.Element {
  if (platform.os !== "macos" || !Native.notchAvailable()) return <Muted>{t("system.floaters.notch_unavailable")}</Muted>;
  const shown = signal(Native.notchShown());
  return (
    <View class="flex-col gap-1">
      <SwitchRow label={t("system.floaters.notch")} name="Notch floater" checked={shown} onChange={(on) => shown.set(on)} />
      <Muted>{t("system.floaters.notch_note")}</Muted>
      <NotchFloater shown={shown()} />
    </View>
  );
}

function MenuBarRow(): JSX.Element {
  if (platform.os !== "macos" || !Native.menubarChartAvailable()) return <Muted>{t("system.floaters.menubar_unavailable")}</Muted>;
  const shown = signal(Native.menubarChartShown());
  return (
    <View class="flex-col gap-1">
      <SwitchRow label={t("system.floaters.menubar")} name="Menu bar chart" checked={shown} onChange={(on) => shown.set(on)} />
      <Muted>{t("system.floaters.menubar_note")}</Muted>
      <MenuBarChart shown={shown()} />
    </View>
  );
}

function ClockRow(props: { sys: SystemModel }): JSX.Element {
  if (!platform.desktop) return <Muted>{t("system.floaters.clock_unavailable")}</Muted>;
  const open = signal(false);
  return (
    <View class="flex-col gap-1">
      <SwitchRow label={t("system.floaters.clock")} name="Desktop clock" checked={open} onChange={(on) => open.set(on)} />
      <View testID="system-desktop-clock">
        <Muted>{open() ? t("system.floaters.clock_open") : t("system.floaters.clock_closed")}</Muted>
      </View>
      <Window
        id="system-clock"
        kind="panel"
        title={t("system.floaters.clock")}
        defaultSize={{ width: 240, height: 104 }}
        defaultPosition={{ x: 56, y: 120 }}
        frame="none"
        transparent
        shadow={false}
        pointerEvents="none"
        level="floating"
        workspaces="all"
        focusable={false}
        activate={false}
        resizable={false}
        taskbar={false}
        open={open()}
        onOpenChange={(e) => {
          if (!e.open) open.set(false);
        }}
      >
        <View class="flex-1 flex-col justify-center px-5 rounded-lg" style={{ backgroundColor: withAlpha(token("card"), 0.82) }}>
          <Text class="text-3xl font-semibold tabular-nums text-card-foreground">{digital(props.sys.now())}</Text>
          <Text class="text-xs text-muted-foreground">{t("system.floaters.clock_caption")}</Text>
        </View>
      </Window>
    </View>
  );
}

export function FloatersSection(props: { sys: SystemModel }): JSX.Element {
  return (
    <View class="flex-col gap-4" style={{ maxWidth: 560 }}>
      <NotchRow />
      <MenuBarRow />
      <ClockRow sys={props.sys} />
    </View>
  );
}
