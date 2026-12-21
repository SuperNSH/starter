import { Text, View, token } from "nsh";
import type { JSX } from "nsh";
import { thousands } from "./content";
import { zoomLabel } from "./perf";
import type { Stage } from "./state";
import type { Lod } from "../../store/viewport";
import { frost } from "../../ui/Glass";
import { t } from "nsh/i18n";

export interface Counts {
  total: number;
  visible: number;
  lod: Lod;
  zoom: number;
}

export function Hud(props: { stage: Stage; counts: () => Counts; frames: () => number }): JSX.Element {
  const stage = props.stage;
  return (
    <View testID="ic-hud" class="flex-col gap-0.5 rounded-lg border border-border px-3 py-2 shadow-md" style={frost(token("card"))}>
      <Text testID="ic-count" class="text-xs text-foreground">
        {t("infinite_canvas.hud.count", { total: thousands(props.counts().total), visible: thousands(props.counts().visible) })}
      </Text>
      <Text testID="ic-lod" class="text-xs text-foreground">
        {t("infinite_canvas.hud.lod", { lod: props.counts().lod, zoom: zoomLabel(props.counts().zoom) })}
      </Text>
      <Text testID="ic-draw" class="text-xs text-foreground">
        {t("infinite_canvas.hud.frame", { n: props.frames() })}
      </Text>
      <Text testID="ic-center" class="text-xs text-foreground">
        {t("infinite_canvas.hud.center", { at: centerText(stage) })}
      </Text>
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
