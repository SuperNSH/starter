import type { CanvasRenderingContext2D } from "nsh";
import { batch, Canvas, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { withAlpha } from "../../ui/Tokens";
import { canvasFont } from "../../ui/Fonts";
import { Stage } from "../../ui/Layout";
import { Caption, Controls, Demo, ToolButton } from "./parts";
import type { Vec } from "./world";

export const NODE = { w: 96, h: 40 };
export const NODE_KEYS = [
  "canvas.graph.node.input",
  "canvas.graph.node.filter",
  "canvas.graph.node.merge",
  "canvas.graph.node.output",
] as const;
export const EDGES: [number, number][] = [
  [0, 1],
  [1, 2],
  [2, 3],
  [0, 2],
  [1, 3],
];
export const START: Vec[] = [
  [116, 120],
  [240, 70],
  [250, 110],
  [60, 220],
];

type Box = [Vec, Vec];

export function nodeAt(world: Vec, nodes: Vec[]): number | null {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const [x, y] = nodes[i] ?? [0, 0];
    if (world[0] >= x && world[0] <= x + NODE.w && world[1] >= y && world[1] <= y + NODE.h) return i;
  }
  return null;
}

export function insideMarquee(node: Vec, rect: Box): boolean {
  const [[x0, y0], [x1, y1]] = rect;
  const left = Math.min(x0, x1);
  const right = Math.max(x0, x1);
  const top = Math.min(y0, y1);
  const bottom = Math.max(y0, y1);
  return node[0] <= right && node[0] + NODE.w >= left && node[1] <= bottom && node[1] + NODE.h >= top;
}

export function drawGraph(cx: CanvasRenderingContext2D, nodes: Vec[], selected: number[], marquee: Box | null): void {
  const center = (i: number): Vec => [(nodes[i]?.[0] ?? 0) + NODE.w / 2, (nodes[i]?.[1] ?? 0) + NODE.h / 2];
  cx.strokeStyle = withAlpha(token("muted-foreground"), 0.6);
  cx.lineWidth = 1.5;
  for (const [a, b] of EDGES) {
    const [ax, ay] = center(a);
    const [bx, by] = center(b);
    cx.beginPath();
    cx.moveTo(ax, ay);
    cx.lineTo(bx, by);
    cx.stroke();
  }
  nodes.forEach((node, i) => {
    const picked = selected.includes(i);
    cx.fillStyle = token("background");
    cx.strokeStyle = picked ? token("chart-1") : withAlpha(token("muted-foreground"), 0.5);
    cx.lineWidth = picked ? 2 : 1;
    cx.beginPath();
    cx.roundRect(node[0], node[1], NODE.w, NODE.h, 8);
    cx.fill();
    cx.stroke();
    cx.font = canvasFont(12);
    cx.textAlign = "center";
    cx.textBaseline = "middle";
    cx.fillStyle = token("foreground");
    cx.fillText(t(NODE_KEYS[i] ?? NODE_KEYS[0]), node[0] + NODE.w / 2, node[1] + NODE.h / 2);
  });
  if (marquee) {
    const [[x0, y0], [x1, y1]] = marquee;
    cx.strokeStyle = token("chart-1");
    cx.lineWidth = 1;
    cx.setLineDash([4, 4]);
    cx.beginPath();
    cx.rect(Math.min(x0, x1), Math.min(y0, y1), Math.max(Math.abs(x0 - x1), 1), Math.max(Math.abs(y0 - y1), 1));
    cx.stroke();
    cx.setLineDash([]);
  }
}

export function NodeGraph(): JSX.Element {
  const nodes = signal<Vec[]>(START.map((p): Vec => [p[0], p[1]]));
  const selected = signal<number[]>([]);
  const marquee = signal<Box | null>(null);
  let dragging: number[] = [];
  let last: Vec = [0, 0];
  return (
    <Demo title={t("canvas.graph.title")} hint={t("canvas.graph.hint")}>
      <Stage>
        <Canvas
          testID="node-graph"
          accessibilityLabel="Node graph"
          style={{ height: 280 }}
          draw={(cx) => drawGraph(cx, nodes(), selected(), marquee())}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(e) => {
            const at: Vec = [e.locationX, e.locationY];
            last = at;
            const hit = nodeAt(at, nodes());
            if (hit !== null) {
              if (!selected().includes(hit)) selected.set([hit]);
              dragging = selected();
            } else {
              selected.set([]);
              marquee.set([at, at]);
            }
            return true;
          }}
          onResponderMove={(e) => {
            const at: Vec = [e.locationX, e.locationY];
            const from = last;
            if (from[0] === at[0] && from[1] === at[1]) return;
            last = at;
            const dx = at[0] - from[0];
            const dy = at[1] - from[1];
            if (dragging.length > 0) {
              const moving = dragging;
              nodes.update((all) => all.map((n, i): Vec => (moving.includes(i) ? [n[0] + dx, n[1] + dy] : n)));
              return;
            }
            const start = marquee();
            if (start === null) return;
            const current: Box = [start[0], at];
            marquee.set(current);
            const all = nodes();
            selected.set(all.flatMap((n, i) => (insideMarquee(n, current) ? [i] : [])));
          }}
          onResponderRelease={() => {
            dragging = [];
            marquee.set(null);
          }}
          onResponderTerminate={() => {
            dragging = [];
            marquee.set(null);
          }}
        />
      </Stage>
      <Controls>
        <View class="flex-row gap-2">
          <ToolButton
            testID="node-graph-reset"
            label={() => t("canvas.action.reset")}
            onPress={() =>
              batch(() => {
                nodes.set(START.map((p): Vec => [p[0], p[1]]));
                selected.set([]);
                marquee.set(null);
              })
            }
          />
        </View>
        <Caption testID="node-graph-selection" text={() => t("canvas.graph.selected", { n: selected().length })} />
        <Caption
          testID="node-graph-first"
          text={() => t("canvas.graph.first", { x: Math.trunc(nodes()[0]?.[0] ?? 0), y: Math.trunc(nodes()[0]?.[1] ?? 0) })}
        />
      </Controls>
    </Demo>
  );
}
