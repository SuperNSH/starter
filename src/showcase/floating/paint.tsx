import { Canvas, token } from "nsh";
import type { CanvasRenderingContext2D, CanvasSize } from "nsh";
import { withAlpha } from "../../ui/Tokens";
import { TOOL_WIDTH, beginMark, extendMark } from "./state";
import type { Floating, Mark, Paint } from "./state";

const SWATCH_TOKENS = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"] as const;

export function swatchColor(index: number): string {
  if (index < 1 || index > SWATCH_TOKENS.length) return token("foreground");
  return token(SWATCH_TOKENS[index - 1]);
}

function strokeMark(cx: CanvasRenderingContext2D, mark: Mark, ink: string): void {
  const first = mark.points[0];
  const last = mark.points[mark.points.length - 1];
  cx.strokeStyle = ink;
  cx.lineWidth = TOOL_WIDTH[mark.tool];
  cx.lineCap = "round";
  cx.lineJoin = "round";
  if (mark.tool === "rectangle") {
    if (first === undefined || last === undefined) return;
    const x = Math.min(first[0], last[0]);
    const y = Math.min(first[1], last[1]);
    const w = Math.abs(first[0] - last[0]);
    const h = Math.abs(first[1] - last[1]);
    cx.fillStyle = withAlpha(ink, 0.15);
    cx.fillRect(x, y, w, h);
    cx.strokeRect(x, y, w, h);
    return;
  }
  cx.beginPath();
  mark.points.forEach(([x, y], i) => {
    if (i === 0) cx.moveTo(x, y);
    else cx.lineTo(x, y);
  });
  if (first !== undefined && mark.points.length === 1) cx.lineTo(first[0] + 0.1, first[1]);
  cx.stroke();
}

export function drawPaint(cx: CanvasRenderingContext2D, size: CanvasSize, paint: Paint): void {
  cx.fillStyle = token("border");
  for (let x = 12; x < size.width; x += 24) {
    for (let y = 12; y < size.height; y += 24) cx.fillRect(x - 0.75, y - 0.75, 1.5, 1.5);
  }
  paint.visible.forEach((on, layer) => {
    if (!on) return;
    for (const mark of paint.marks) {
      if (mark.layer === layer) strokeMark(cx, mark, swatchColor(mark.swatch));
    }
  });
}

export function PaintCanvas(props: { f: Floating }) {
  const { f } = props;
  return (
    <Canvas
      testID="floating-canvas"
      accessibilityLabel="Paint canvas"
      class="absolute inset-0"
      draw={(cx, size) => {
        f.repaints.count += 1;
        drawPaint(cx, size, f.paint());
      }}
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        const at: [number, number] = [e.locationX, e.locationY];
        f.cursor.set({ x: at[0], y: at[1] });
        f.paint.set(beginMark(f.paint(), at));
        return true;
      }}
      onResponderMove={(e) => {
        const at: [number, number] = [e.locationX, e.locationY];
        f.cursor.set({ x: at[0], y: at[1] });
        f.paint.set(extendMark(f.paint(), at));
      }}
    />
  );
}
