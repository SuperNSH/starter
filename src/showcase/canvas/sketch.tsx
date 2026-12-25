import type { CanvasRenderingContext2D } from "nsh";
import { Canvas, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { ChoiceButton } from "../../ui/Button";
import { Stage } from "../../ui/Layout";
import { canvasFont } from "../../ui/Fonts";
import { Caption, Controls, Demo, seriesColor, ToolButton } from "./parts";
import { strokes, type Point, type Stroke } from "./state";

export type { Point, Stroke } from "./state";

export const WIDTHS = [2, 4, 8];
const DOT_STEP = 16;

export function drawSketch(cx: CanvasRenderingContext2D, width: number, height: number, strokes: Stroke[], hint: string): void {
  cx.fillStyle = token("border");
  for (let x = 8; x < width; x += DOT_STEP) {
    for (let y = 8; y < height; y += DOT_STEP) cx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
  }
  if (strokes.length === 0 && width > 0) {
    cx.font = canvasFont(14);
    cx.fillStyle = token("muted-foreground");
    cx.textAlign = "center";
    cx.textBaseline = "middle";
    cx.fillText(hint, width / 2, height / 2);
  }
  cx.lineCap = "round";
  cx.lineJoin = "round";
  for (const stroke of strokes) {
    cx.strokeStyle = seriesColor(stroke.series);
    cx.lineWidth = stroke.width;
    cx.beginPath();
    stroke.points.forEach((p, i) => (i === 0 ? cx.moveTo(p[0], p[1]) : cx.lineTo(p[0], p[1])));
    cx.stroke();
  }
}

export function Sketch(): JSX.Element {
  const series = signal(0);
  const width = signal(WIDTHS[1]);
  const count = (): string => {
    const all = strokes();
    const points = all.reduce((n, s) => n + s.points.length, 0);
    return t("canvas.sketch.count", { strokes: all.length, points });
  };
  return (
    <Demo title={t("canvas.sketch.title")}>
      <Stage>
        <Canvas
          testID="sketch"
          accessibilityLabel="Drawing canvas"
          style={{ height: 220 }}
          draw={(cx, size) => drawSketch(cx, size.width, size.height, strokes(), t("canvas.sketch.hint"))}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(e) => {
            const at: Point = [e.locationX, e.locationY];
            strokes.set([...strokes(), { series: series(), width: width(), points: [at] }]);
            return true;
          }}
          onResponderMove={(e) => {
            const at: Point = [e.locationX, e.locationY];
            strokes.update((all) => {
              const last = all[all.length - 1];
              if (!last) return all;
              const tail = last.points[last.points.length - 1];
              if (tail && tail[0] === at[0] && tail[1] === at[1]) return all;
              return [...all.slice(0, -1), { ...last, points: [...last.points, at] }];
            });
          }}
        />
      </Stage>
      <View class="flex-row flex-wrap items-center gap-2">
        <View class="flex-row items-center gap-2">
          {WIDTHS.map((w) => (
            <ChoiceButton name={"Line " + w} selected={width() === w} onPress={() => width.set(w)}>
              <View class="w-4 rounded-full bg-foreground" style={{ height: w }} />
            </ChoiceButton>
          ))}
        </View>
        <View class="flex-row items-center gap-2">
          {[0, 1, 2].map((s) => (
            <ChoiceButton name={"Colour " + (s + 1)} selected={series() === s} onPress={() => series.set(s)}>
              <View class="h-4 w-4 rounded-full" style={{ backgroundColor: seriesColor(s) }} />
            </ChoiceButton>
          ))}
        </View>
      </View>
      <Controls>
        <View class="flex-row gap-2">
          <ToolButton label={() => t("canvas.action.undo")} disabled={() => strokes().length === 0} onPress={() => strokes.set(strokes().slice(0, -1))} />
          <ToolButton label={() => t("canvas.action.clear")} disabled={() => strokes().length === 0} onPress={() => strokes.set([])} />
        </View>
        <Caption testID="stroke-count" text={count} />
      </Controls>
    </Demo>
  );
}
