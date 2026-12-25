import type { CanvasRenderingContext2D } from "nsh";
import { batch, Canvas, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { withAlpha } from "../../ui/Tokens";
import { canvasFont } from "../../ui/Fonts";
import { Stage } from "../../ui/Layout";
import { Caption, Controls, Demo, roundAway, ToolButton } from "./parts";
import * as design from "../../ui/Design";

export type Vec = [number, number];

export const NODE = { w: 120, h: 56 };
export const NODES = [
  { name: "Aurora", x: -140, y: -40 },
  { name: "Notes", x: 70, y: 0 },
  { name: "Orbit", x: 90, y: 60 },
];
const GRID = 24;
const ZOOM_MIN = 0.25;
const ZOOM_MAX = 4;

export function toScreen(world: Vec, pan: Vec, zoom: number, center: Vec): Vec {
  return [world[0] * zoom + pan[0] + center[0], world[1] * zoom + pan[1] + center[1]];
}

export function toWorld(screen: Vec, pan: Vec, zoom: number, center: Vec): Vec {
  return [(screen[0] - pan[0] - center[0]) / zoom, (screen[1] - pan[1] - center[1]) / zoom];
}

export function nodeAt(world: Vec, nodes: Vec[]): number | null {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const [x, y] = nodes[i] ?? [0, 0];
    if (world[0] >= x - NODE.w / 2 && world[0] <= x + NODE.w / 2 && world[1] >= y - NODE.h / 2 && world[1] <= y + NODE.h / 2) return i;
  }
  return null;
}

function positive(value: number, step: number): number {
  const offset = value % step;
  return offset < 0 ? offset + step : offset;
}

export function drawWorld(cx: CanvasRenderingContext2D, width: number, height: number, pan: Vec, zoom: number, nodes: Vec[], selected: number | null): void {
  const center: Vec = [width / 2, height / 2];
  const to = (world: Vec): Vec => toScreen(world, pan, zoom, center);
  const step = GRID * zoom;
  cx.strokeStyle = withAlpha(token("border"), 0.5);
  cx.lineWidth = 1;
  for (let x = positive(center[0] + pan[0], step); x < width; x += step) {
    cx.beginPath();
    cx.moveTo(x, 0);
    cx.lineTo(x, height);
    cx.stroke();
  }
  for (let y = positive(center[1] + pan[1], step); y < height; y += step) {
    cx.beginPath();
    cx.moveTo(0, y);
    cx.lineTo(width, y);
    cx.stroke();
  }
  const [ox, oy] = to([0, 0]);
  cx.strokeStyle = withAlpha(token("muted-foreground"), 0.6);
  cx.beginPath();
  cx.moveTo(0, oy);
  cx.lineTo(width, oy);
  cx.moveTo(ox, 0);
  cx.lineTo(ox, height);
  cx.stroke();
  cx.strokeStyle = withAlpha(token("chart-3"), 0.7);
  cx.lineWidth = 2 * zoom;
  cx.lineCap = "round";
  cx.lineJoin = "round";
  cx.beginPath();
  nodes.forEach((node, i) => {
    const [sx, sy] = to(node);
    if (i === 0) cx.moveTo(sx, sy);
    else cx.lineTo(sx, sy);
  });
  cx.stroke();
  NODES.forEach((node, i) => {
    const [sx, sy] = to(nodes[i] ?? [0, 0]);
    const w = NODE.w * zoom;
    const h = NODE.h * zoom;
    const picked = selected === i;
    cx.fillStyle = token("background");
    cx.strokeStyle = picked ? token("chart-1") : withAlpha(token("muted-foreground"), 0.5);
    cx.lineWidth = picked ? 2 : 1;
    cx.beginPath();
    cx.roundRect(sx - w / 2, sy - h / 2, w, h, 8 * zoom);
    cx.fill();
    cx.stroke();
    cx.font = canvasFont(12 * zoom);
    cx.textAlign = "center";
    cx.textBaseline = "middle";
    cx.fillStyle = token("foreground");
    cx.fillText(node.name, sx, sy);
  });
}

export function WorldBoard(): JSX.Element {
  const pan = signal<Vec>([0, 0]);
  const zoom = signal(1);
  const nodes = signal<Vec[]>(NODES.map((n): Vec => [n.x, n.y]));
  const selected = signal<number | null>(null);
  const size = signal<Vec>([0, 0]);
  let dragNode: number | null = null;
  let last: Vec = [0, 0];
  const centerOf = (): Vec => [size()[0] / 2, size()[1] / 2];
  const zoomBy = (factor: number): void => {
    const old = zoom();
    const next = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, old * factor));
    const ratio = next / old;
    zoom.set(next);
    pan.set([pan()[0] * ratio, pan()[1] * ratio]);
  };
  const cameraText = (): string => t("canvas.world.camera", { zoom: roundAway(zoom() * 100), x: roundAway(pan()[0]), y: roundAway(pan()[1]) });
  const underText = (): string => {
    const center = toWorld(centerOf(), pan(), zoom(), centerOf());
    const hit = nodeAt(center, nodes());
    return t("canvas.world.center", { x: roundAway(center[0]), y: roundAway(center[1]), under: hit === null ? t("canvas.none") : NODES[hit]?.name ?? "" });
  };
  const selectionText = (): string => {
    const i = selected();
    if (i === null) return t("canvas.selected", { name: t("canvas.none") });
    const [x, y] = nodes()[i] ?? [0, 0];
    return t("canvas.world.selected", { name: NODES[i]?.name ?? "", x: roundAway(x), y: roundAway(y) });
  };
  return (
    <Demo title={t("canvas.world.title")}>
      <Stage>
        <Canvas
          testID="world-board"
          accessibilityLabel="Infinite board"
          style={{ height: design.showcase.canvas }}
          draw={(cx, s) => drawWorld(cx, s.width, s.height, pan(), zoom(), nodes(), selected())}
          onLayout={(e) => size.set([e.bounds.size.width, e.bounds.size.height])}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(e) => {
            const at: Vec = [e.locationX, e.locationY];
            last = at;
            dragNode = nodeAt(toWorld(at, pan(), zoom(), centerOf()), nodes());
            if (dragNode !== null) selected.set(dragNode);
            return true;
          }}
          onResponderMove={(e) => {
            const at: Vec = [e.locationX, e.locationY];
            const from = last;
            if (from[0] === at[0] && from[1] === at[1]) return;
            last = at;
            const dx = at[0] - from[0];
            const dy = at[1] - from[1];
            if (dragNode !== null) {
              const i = dragNode;
              const z = zoom();
              nodes.update((all) => all.map((n, j): Vec => (j === i ? [n[0] + dx / z, n[1] + dy / z] : n)));
            } else {
              pan.set([pan()[0] + dx, pan()[1] + dy]);
            }
          }}
          onResponderRelease={() => {
            dragNode = null;
          }}
          onResponderTerminate={() => {
            dragNode = null;
          }}
          onPinch={(e) => zoomBy(1 + e.delta)}
        />
      </Stage>
      <Controls>
        <View class="flex-row gap-2">
          <ToolButton label={() => t("canvas.world.zoom_in")} onPress={() => zoomBy(1.25)} />
          <ToolButton label={() => t("canvas.world.zoom_out")} onPress={() => zoomBy(0.8)} />
          <ToolButton
            label={() => t("canvas.world.recenter")}
            onPress={() =>
              batch(() => {
                zoom.set(1);
                pan.set([0, 0]);
              })
            }
          />
        </View>
        <Caption testID="world-readout" text={cameraText} />
        <Caption testID="world-center" text={underText} />
        <Caption testID="world-selection" text={selectionText} />
      </Controls>
    </Demo>
  );
}
