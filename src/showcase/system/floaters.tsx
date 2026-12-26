import { platform, signal, View } from "nsh";
import type { JSX } from "nsh";
import { Window } from "nsh/desktop";
import { t } from "nsh/i18n";
import { MenuBarChart, Native, NotchFloater } from "starter-native";
import { SwitchRow } from "../../ui/Controls";
import { Card, Divider } from "../../ui/Layout";
import { Caption, Muted, Title } from "../../ui/Text";
import { popoverGround } from "../../ui/Glass";
import { GlassPanel } from "../../ui/LiquidGlass";
import * as design from "../../ui/Design";
import { digital } from "./clock";
import type { SystemModel } from "./state";
import { opensWindows } from "../../ui/Desktop";

function NotchRow(): JSX.Element {
  if (platform.os !== "macos" || !Native.notchAvailable()) return <Muted>{t("system.floaters.notch_unavailable")}</Muted>;
  const shown = signal(Native.notchShown());
  return (
    <View class="flex-col gap-1">
      <SwitchRow label={t("system.floaters.notch")} checked={shown} onChange={(on) => shown.set(on)} />
      <Caption>{t("system.floaters.notch_note")}</Caption>
      <NotchFloater shown={shown()} />
    </View>
  );
}

function MenuBarRow(): JSX.Element {
  if (platform.os !== "macos" || !Native.menubarChartAvailable()) return <Muted>{t("system.floaters.menubar_unavailable")}</Muted>;
  const shown = signal(Native.menubarChartShown());
  return (
    <View class="flex-col gap-1">
      <SwitchRow label={t("system.floaters.menubar")} checked={shown} onChange={(on) => shown.set(on)} />
      <MenuBarChart shown={shown()} />
    </View>
  );
}

function ClockRow(props: { sys: SystemModel }): JSX.Element {
  if (!opensWindows()) return <Muted>{t("system.floaters.clock_unavailable")}</Muted>;
  const open = signal(false);
  return (
    <View class="flex-col gap-1">
      <SwitchRow label={t("system.floaters.clock")} checked={open} onChange={(on) => open.set(on)} />
      <View testID="system-desktop-clock">
        <Caption>{open() ? t("system.floaters.clock_open") : t("system.floaters.clock_closed")}</Caption>
      </View>
      <Window
        id="system-clock"
        kind="panel"
        title={t("system.floaters.clock")}
        defaultSize={{ width: 240, height: 104 }}
        defaultPosition={{ x: 56, y: 120 }}
        frame="none"
        transparent={platform.os !== "windows"}
        backdrop={platform.os === "windows" ? "popover" : "none"}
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
        <View class="flex-1 flex-col justify-center overflow-hidden rounded-(--radius-overlay) border border-border px-6" style={popoverGround()}>
          <GlassPanel surface="popover" radius={design.radius.overlay} blurredBehind={platform.os === "windows"} />
          <Title class="tabular-nums text-card-foreground">{digital(props.sys.now())}</Title>
          <Caption>{t("system.floaters.clock_caption")}</Caption>
        </View>
      </Window>
    </View>
  );
}

export function FloatersSection(props: { sys: SystemModel }): JSX.Element {
  return (
    <Card>
      <NotchRow />
      <Divider />
      <MenuBarRow />
      <Divider />
      <ClockRow sys={props.sys} />
    </Card>
  );
}
