import type { CanvasRenderingContext2D } from "nsh";
import { batch, Canvas, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { withAlpha } from "../../ui/Tokens";
import { Stage } from "../../ui/Layout";
import { Caption, Controls, Demo, seriesColor, ToolButton } from "./parts";
import type { Vec } from "./world";
import * as design from "../../ui/Design";

export const ANCHOR_SIDE = 12;
export const CONTROL_SIDE = 10;
export const START: Vec[] = [
  [50, 200],
  [164, 120],
  [250, 190],
  [320, 60],
];

export function handleAt(world: Vec, points: Vec[]): number | null {
  let best: number | null = null;
  points.forEach((p, i) => {
    const side = i === 0 || i === 3 ? ANCHOR_SIDE : CONTROL_SIDE;
    if (Math.abs(world[0] - p[0]) <= side && Math.abs(world[1] - p[1]) <= side) best = i;
  });
  return best;
}

function dot(cx: CanvasRenderingContext2D, p: Vec, radius: number): void {
  cx.beginPath();
  cx.arc(p[0], p[1], radius, 0, Math.PI * 2);
  cx.closePath();
}

export function drawBezier(cx: CanvasRenderingContext2D, points: Vec[], dragging: number | null): void {
  cx.strokeStyle = withAlpha(token("muted-foreground"), 0.6);
  cx.lineWidth = 1;
  cx.beginPath();
  cx.moveTo(points[0]?.[0] ?? 0, points[0]?.[1] ?? 0);
  cx.lineTo(points[1]?.[0] ?? 0, points[1]?.[1] ?? 0);
  cx.stroke();
  cx.beginPath();
  cx.moveTo(points[3]?.[0] ?? 0, points[3]?.[1] ?? 0);
  cx.lineTo(points[2]?.[0] ?? 0, points[2]?.[1] ?? 0);
  cx.stroke();
  cx.strokeStyle = token("foreground");
  cx.lineWidth = 2;
  cx.beginPath();
  const [p0, p1, p2, p3] = [points[0], points[1], points[2], points[3]];
  if (p0 && p1 && p2 && p3) {
    cx.moveTo(p0[0], p0[1]);
    cx.bezierCurveTo(p1[0], p1[1], p2[0], p2[1], p3[0], p3[1]);
  }
  cx.stroke();
  points.forEach((p, i) => {
    const anchor = i === 0 || i === 3;
    const picked = dragging === i;
    if (anchor) {
      cx.fillStyle = withAlpha(seriesColor(0), picked ? 1 : 0.9);
      dot(cx, p, ANCHOR_SIDE / 2);
      cx.fill();
    } else {
      cx.fillStyle = token("background");
      cx.strokeStyle = seriesColor(1);
      cx.lineWidth = picked ? 2 : 1;
      dot(cx, p, CONTROL_SIDE / 2);
      cx.fill();
      cx.stroke();
    }
  });
}

export function controlsText(points: Vec[]): string {
  const [, c1, c2] = points;
  return "c1 " + Math.trunc(c1?.[0] ?? 0) + ", " + Math.trunc(c1?.[1] ?? 0) + " · c2 " + Math.trunc(c2?.[0] ?? 0) + ", " + Math.trunc(c2?.[1] ?? 0);
}

export function BezierEditor(): JSX.Element {
  const points = signal<Vec[]>(START.map((p): Vec => [p[0], p[1]]));
  const dragging = signal<number | null>(null);
  let grabbed: number | null = null;
  return (
    <Demo title={t("canvas.bezier.title")}>
      <Stage>
        <Canvas
          testID="bezier"
          accessibilityLabel="Bézier editor"
          style={{ height: design.showcase.canvas }}
          draw={(cx) => drawBezier(cx, points(), dragging())}
          onStartShouldSetResponder={(e) => handleAt([e.locationX, e.locationY], points()) !== null}
          onResponderGrant={(e) => {
            grabbed = handleAt([e.locationX, e.locationY], points());
            if (grabbed === null) return false;
            dragging.set(grabbed);
            return true;
          }}
          onResponderMove={(e) => {
            const i = grabbed;
            if (i === null) return;
            points.update((all) => all.map((p, j): Vec => (j === i ? [e.locationX, e.locationY] : p)));
          }}
          onResponderRelease={() => {
            grabbed = null;
            dragging.set(null);
          }}
          onResponderTerminate={() => {
            grabbed = null;
            dragging.set(null);
          }}
        />
      </Stage>
      <Controls>
        <View class="flex-row gap-2">
          <ToolButton
            testID="bezier-reset"
            label={() => t("canvas.action.reset")}
            onPress={() =>
              batch(() => {
                points.set(START.map((p): Vec => [p[0], p[1]]));
              })
            }
          />
        </View>
        <Caption testID="bezier-controls" text={() => controlsText(points())} />
      </Controls>
    </Demo>
  );
}
