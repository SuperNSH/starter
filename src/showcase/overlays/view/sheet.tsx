import { Sheet } from "nsh/base";
import { Text, View, safeArea, signal, token, windowSize } from "nsh";
import type { Placement, Signal, ViewStyle } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../../ui/Button";
import { SwitchRow } from "../../../ui/Controls";
import { sheetGround } from "../../../ui/Glass";
import { GlassPanel } from "../../../ui/LiquidGlass";
import { panelCorners, sheetTop } from "../../../ui/Sheet";
import { backdrop } from "../../../ui/Tokens";
import { readSaid, sayKeyed, sayOf, sayWith, type Said } from "../said";
import { Caption, SaidLine, StatusLine } from "./common";
import { sheetReasonKey, sideKey } from "./reasons";
import * as design from "../../../ui/Design";

function detentHeight(detent: number): number {
  const height = windowSize().height;
  return height * (detent === 0 ? 0.4 : detent === 2 ? 0.9 : 0.6);
}

function panelStyle(side: Placement, detent: number, ground: ViewStyle): ViewStyle {
  const edge: ViewStyle = { borderWidth: design.border.hairline, borderColor: token("border"), ...ground };
  if (side !== "bottom") return { ...edge, width: 340, paddingTop: sheetTop(side, 20), borderTopLeftRadius: 12, borderBottomLeftRadius: 12 };
  return {
    ...edge,
    height: detentHeight(detent),
    paddingBottom: safeArea().bottom + 20,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
  };
}

export function SheetSection(): JSX.Element {
  const open = signal(false);
  const side = signal<Placement>("bottom");
  const detent = signal(1);
  const push = signal(true);
  const mentions = signal(false);
  const status = signal<Said>(sayOf("overlays.status.closed"));
  return (
    <View class="flex-col gap-3">
      <View class="flex-row flex-wrap items-center gap-2">
        <Button
          variant="outline"
          onPress={() => {
            const next: Placement = windowSize().width >= 600 ? "right" : "bottom";
            side.set(next);
            status.set(sayKeyed("overlays.sheet.opened_as", sideKey(next)));
            open.set(true);
          }}
        >
          {t("overlays.sheet.open")}
        </Button>
        <Button variant="ghost" onPress={() => detent.set(0)}>
          {t("overlays.sheet.short")}
        </Button>
        <Button variant="ghost" onPress={() => detent.set(1)}>
          {t("overlays.sheet.half")}
        </Button>
        <Button variant="ghost" onPress={() => detent.set(2)}>
          {t("overlays.sheet.tall")}
        </Button>
      </View>
      <SwitchRow
        label={t("overlays.sheet.push")}
        name={t("overlays.sheet.push", { locale: "en" })}
        checked={push}
        onChange={(next) => push.set(next)}
      />
      <SwitchRow
        label={t("overlays.sheet.mentions")}
        name={t("overlays.sheet.mentions", { locale: "en" })}
        checked={mentions}
        onChange={(next) => mentions.set(next)}
      />
      <Caption note="overlays.sheet.note" />
      <StatusLine>{readSaid(sayWith("overlays.sheet.detent_of", String(detent())))}</StatusLine>
      <SaidLine note={status} />
      <If when={open()}>
        <SheetHost open={open} side={side} detent={detent} push={push} mentions={mentions} status={status} />
      </If>
    </View>
  );
}

interface SheetHostProps {
  open: Signal<boolean>;
  side: Signal<Placement>;
  detent: Signal<number>;
  push: Signal<boolean>;
  mentions: Signal<boolean>;
  status: Signal<Said>;
}

function SheetHost(props: SheetHostProps): JSX.Element {
  return (
    <Sheet
      open={props.open()}
      side={props.side()}
      closeOnSwipe={props.side() === "bottom"}
      popupClass="flex-col gap-4 p-5 shadow-lg text-card-foreground"
      popupStyle={panelStyle(props.side(), props.detent(), sheetGround())}
      backdropStyle={{ backgroundColor: backdrop() }}
      onOpenChange={(e) => {
        if (e.open) return;
        props.status.set(sayKeyed("overlays.sheet.closed_by", sheetReasonKey(e.reason)));
        props.open.set(false);
      }}
    >
      <GlassPanel surface="dialog" radius={panelCorners(props.side())} />
      <View class="flex-col gap-3">
        <View class="flex-row items-center justify-between">
          <Text class="text-lg font-semibold text-foreground">{t("overlays.sheet.heading")}</Text>
          <Button
            variant="primary"
            onPress={() => {
              props.status.set(sayOf("overlays.sheet.closed_done"));
              props.open.set(false);
            }}
          >
            {t("overlays.done")}
          </Button>
        </View>
        <SwitchRow
          label={t("overlays.sheet.push")}
          name={t("overlays.sheet.push", { locale: "en" })}
          checked={props.push}
          onChange={(next) => props.push.set(next)}
        />
        <SwitchRow
          label={t("overlays.sheet.mentions")}
          name={t("overlays.sheet.mentions", { locale: "en" })}
          checked={props.mentions}
          onChange={(next) => props.mentions.set(next)}
        />
        <Text class="text-xs text-muted-foreground">
          {readSaid(sayWith("overlays.sheet.detent", String(props.detent())))}
        </Text>
        <If when={props.detent() === 2}>
          <Text testID="sheet-tall-marker" class="text-xs text-muted-foreground">
            {t("overlays.sheet.tall_marker")}
          </Text>
        </If>
      </View>
    </Sheet>
  );
}
