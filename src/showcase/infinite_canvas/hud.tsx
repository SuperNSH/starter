import { Text, View } from "nsh";
import type { JSX } from "nsh";
import { thousands } from "./content";
import { zoomLabel } from "./perf";
import type { Stage } from "./state";
import type { Lod } from "../../store/viewport";

export interface Counts {
  total: number;
  visible: number;
  lod: Lod;
  zoom: number;
}

export function Hud(props: { stage: Stage; counts: () => Counts; frames: () => number }): JSX.Element {
  const stage = props.stage;
  return (
    <View testID="ic-hud" class="flex-col gap-0.5 rounded-lg border border-border bg-card px-3 py-2 shadow-sm">
      <Text testID="ic-count" class="text-xs text-foreground">
        {thousands(props.counts().total) + " notes · " + thousands(props.counts().visible) + " visible"}
      </Text>
      <Text testID="ic-lod" class="text-xs text-foreground">
        {"LOD " + props.counts().lod + " · zoom " + zoomLabel(props.counts().zoom)}
      </Text>
      <Text testID="ic-draw" class="text-xs text-foreground">
        {"frame " + props.frames()}
      </Text>
      <Text testID="ic-center" class="text-xs text-foreground">
        {"center " + centerText(stage)}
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
  const flying = stage.flying() ? " · flying" : "";
  return roundAway(c[0]) + ", " + roundAway(c[1]) + flying;
}
