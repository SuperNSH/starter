import { View } from "nsh";
import type { JSX } from "nsh";
import { thousands } from "./content";
import { zoomLabel } from "./perf";
import type { Stage } from "./state";
import type { Lod } from "../../store/viewport";
import { popoverGround } from "../../ui/Glass";
import { GlassPanel } from "../../ui/LiquidGlass";
import * as design from "../../ui/Design";
import { t } from "nsh/i18n";
import { Caption } from "../../ui/Text";

export interface Counts {
  total: number;
  visible: number;
  lod: Lod;
  zoom: number;
}

export function Hud(props: { stage: Stage; counts: () => Counts; frames: () => number }): JSX.Element {
  const stage = props.stage;
  return (
    <View testID="ic-hud" class="flex-col gap-1 rounded-(--radius-overlay) border border-border px-3 py-2 shadow-overlay" style={popoverGround()}>
      <GlassPanel surface="popover" radius={design.radius.overlay} />
      <Caption testID="ic-count">
        {t("infinite_canvas.hud.count", { total: thousands(props.counts().total), visible: thousands(props.counts().visible) })}
      </Caption>
      <Caption testID="ic-lod">
        {t("infinite_canvas.hud.lod", { lod: props.counts().lod, zoom: zoomLabel(props.counts().zoom) })}
      </Caption>
      <Caption testID="ic-draw">
        {t("infinite_canvas.hud.frame", { n: props.frames() })}
      </Caption>
      <Caption testID="ic-center">
        {t("infinite_canvas.hud.center", { at: centerText(stage) })}
      </Caption>
    </View>
  );
}

function roundAway(x: number): number {
  return Math.sign(x) * Math.round(Math.abs(x));
}

function centerText(stage: Stage): string {
  const cam = stage.camera();
  const v = stage.view();
  const c: [number, number] = [cam.x + v[0] / 2 / cam.zoom, cam.y + v[1] / 2 / cam.zoom];
  const flying = stage.flying() ? " · " + t("infinite_canvas.hud.flying") : "";
  return roundAway(c[0]) + ", " + roundAway(c[1]) + flying;
}
