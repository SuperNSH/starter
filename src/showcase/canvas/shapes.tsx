import type { CanvasRenderingContext2D } from "nsh";
import { batch, Canvas, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { withAlpha } from "../../ui/Tokens";
import { Stage } from "../../ui/Layout";
import { Caption, Controls, Demo, seriesColor, ToolButton } from "./parts";
import type { Vec } from "./world";

export type Kind = "rect" | "ellipse" | "triangle";

export interface Shape {
  kind: Kind;
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Drag {
  moving: boolean;
  index: number;
}

const HANDLES = 8;
const HANDLE_HALF = 6;
const MIN_SIDE = 20;

export const START: Shape[] = [
  { kind: "rect", x: 14, y: 90, w: 150, h: 84 },
  { kind: "ellipse", x: 210, y: 30, w: 110, h: 70 },
  { kind: "triangle", x: 60, y: 220, w: 120, h: 70 },
];

export function handlePosition(s: Shape, handle: number): Vec {
  const right = s.x + s.w;
  const bottom = s.y + s.h;
  const midX = s.x + s.w / 2;
  const midY = s.y + s.h / 2;
  const spots: Vec[] = [[s.x, s.y], [midX, s.y], [right, s.y], [right, midY], [right, bottom], [midX, bottom], [s.x, bottom], [s.x, midY]];
  return spots[handle % HANDLES] ?? [s.x, s.y];
}

export function handleAt(world: Vec, s: Shape): number | null {
  for (let i = 0; i < HANDLES; i++) {
    const [hx, hy] = handlePosition(s, i);
    if (Math.abs(world[0] - hx) <= HANDLE_HALF + 4 && Math.abs(world[1] - hy) <= HANDLE_HALF + 4) return i;
  }
  return null;
}

export function shapeAt(world: Vec, shapes: Shape[]): number | null {
  for (let i = shapes.length - 1; i >= 0; i--) {
    const s = shapes[i];
    if (!s) continue;
    const cx = s.x + s.w / 2;
    const cy = s.y + s.h / 2;
    if (s.kind === "ellipse") {
      const dx = (world[0] - cx) / (s.w / 2);
      const dy = (world[1] - cy) / (s.h / 2);
      if (dx * dx + dy * dy <= 1) return i;
    } else if (world[0] >= s.x && world[0] <= s.x + s.w && world[1] >= s.y && world[1] <= s.y + s.h) {
      return i;
    }
  }
  return null;
}

export function resize(start: Shape, handle: number, to: Vec): Shape {
  const out = { ...start };
  const east = handle === 2 || handle === 3 || handle === 4;
  const west = handle === 6 || handle === 7 || handle === 0;
  const south = handle === 4 || handle === 5 || handle === 6;
  const north = handle === 0 || handle === 1 || handle === 2;
  if (west) {
    const right = Math.max(start.x + start.w, to[0] + MIN_SIDE);
    out.x = Math.min(to[0], right - MIN_SIDE);
    out.w = right - out.x;
  }
  if (east) out.w = Math.max(to[0] - start.x, MIN_SIDE);
  if (north) {
    const bottom = Math.max(start.y + start.h, to[1] + MIN_SIDE);
    out.y = Math.min(to[1], bottom - MIN_SIDE);
    out.h = bottom - out.y;
  }
  if (south) out.h = Math.max(to[1] - start.y, MIN_SIDE);
  return out;
}

export function boundsText(s: Shape): string {
  return Math.trunc(s.x) + ", " + Math.trunc(s.y) + " · " + Math.trunc(s.w) + " × " + Math.trunc(s.h);
}

function outline(cx: CanvasRenderingContext2D, s: Shape): void {
  cx.beginPath();
  if (s.kind === "rect") cx.roundRect(s.x, s.y, s.w, s.h, 6);
  else if (s.kind === "ellipse") cx.ellipse(s.x + s.w / 2, s.y + s.h / 2, s.w / 2, s.h / 2, 0, 0, Math.PI * 2);
  else {
    cx.moveTo(s.x + s.w / 2, s.y);
    cx.lineTo(s.x + s.w, s.y + s.h);
    cx.lineTo(s.x, s.y + s.h);
    cx.closePath();
  }
}

export function drawShapes(cx: CanvasRenderingContext2D, shapes: Shape[], selected: number | null, drag: Drag | null): void {
  shapes.forEach((s, i) => {
    const picked = drag !== null && drag.moving && drag.index === i;
    cx.fillStyle = withAlpha(seriesColor(i), picked ? 0.55 : 0.35);
    outline(cx, s);
    cx.fill();
    if (selected === i) {
      cx.strokeStyle = token("chart-1");
      cx.lineWidth = 1.5;
      cx.beginPath();
      cx.roundRect(s.x, s.y, s.w, s.h, 6);
      cx.stroke();
      cx.fillStyle = token("foreground");
      for (let h = 0; h < HANDLES; h++) {
        const [hx, hy] = handlePosition(s, h);
        cx.fillRect(hx - HANDLE_HALF, hy - HANDLE_HALF, HANDLE_HALF * 2, HANDLE_HALF * 2);
      }
    } else {
      cx.strokeStyle = withAlpha(token("foreground"), 0.5);
      cx.lineWidth = 1;
      cx.beginPath();
      cx.roundRect(s.x, s.y, s.w, s.h, 6);
      cx.stroke();
    }
  });
}

export function ShapeEditing(): JSX.Element {
  const shapes = signal<Shape[]>(START.map((s) => ({ ...s })));
  const drag = signal<Drag | null>(null);
  const selected = signal<number | null>(null);
  let last: Vec = [0, 0];
  let resizeStart: Shape = START[0] ?? { kind: "rect", x: 0, y: 0, w: 0, h: 0 };
  const selectionText = (): string => {
    const i = selected();
    const shape = i === null ? undefined : shapes()[i];
    return t("canvas.shape.bounds", { bounds: shape ? boundsText(shape) : t("canvas.none") });
  };
  return (
    <Demo title={t("canvas.shape.title")} hint={t("canvas.shape.hint")}>
      <Stage>
        <Canvas
          testID="shape-edit"
          accessibilityLabel="Shape editor"
          style={{ height: 300 }}
          draw={(cx) => drawShapes(cx, shapes(), selected(), drag())}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(e) => {
            const at: Vec = [e.locationX, e.locationY];
            const all = shapes();
            last = at;
            const current = selected();
            const handled = current === null ? undefined : all[current];
            const handle = handled ? handleAt(at, handled) : null;
            if (current !== null && handled && handle !== null) {
              batch(() => {
                resizeStart = { ...handled };
                drag.set({ moving: false, index: handle });
              });
              return true;
            }
            const hit = shapeAt(at, all);
            if (hit !== null) {
              batch(() => {
                selected.set(hit);
                drag.set({ moving: true, index: hit });
              });
              return true;
            }
            selected.set(null);
            return false;
          }}
          onResponderMove={(e) => {
            const d = drag();
            if (d === null) return;
            const at: Vec = [e.locationX, e.locationY];
            const from = last;
            if (from[0] === at[0] && from[1] === at[1]) return;
            last = at;
            if (d.moving) {
              shapes.update((all) => all.map((s, i) => (i === d.index ? { ...s, x: s.x + at[0] - from[0], y: s.y + at[1] - from[1] } : s)));
              return;
            }
            const target = selected();
            if (target === null) return;
            const start = resizeStart;
            shapes.update((all) => all.map((s, i) => (i === target ? resize(start, d.index, at) : s)));
          }}
          onResponderRelease={() => drag.set(null)}
          onResponderTerminate={() => drag.set(null)}
        />
      </Stage>
      <Controls>
        <View class="flex-row gap-2">
          <ToolButton
            testID="shape-edit-reset"
            label={() => t("canvas.action.reset")}
            onPress={() =>
              batch(() => {
                shapes.set(START.map((s) => ({ ...s })));
                selected.set(null);
                drag.set(null);
              })
            }
          />
        </View>
        <Caption testID="shape-edit-selection" text={selectionText} />
      </Controls>
    </Demo>
  );
}
