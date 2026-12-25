import { Canvas, Image, View, effect, platform, token, windowSize } from "nsh";
import type { CanvasRenderingContext2D, CanvasSize } from "nsh";
import { withAlpha } from "../../ui/Tokens";
import { Stage as DrawingArea } from "../../ui/Layout";
import { Label } from "../../ui/Text";
import { isIdentity } from "./adjust";
import { pngUrl } from "./pixels";
import { SWATCH_TOKEN, spans } from "./state";
import type { Editor, Pt, Rect } from "./state";

function cropSpan(ed: Editor): [Pt, Pt] | null {
  const dr = ed.drag();
  if (ed.tool() === "crop" && dr !== null) return [dr.start, dr.now];
  const r: Rect | null = ed.crop();
  if (r !== null) return [[r.x, r.y], [r.x + r.w, r.y + r.h]];
  return null;
}

export function drawOverlay(cx: CanvasRenderingContext2D, size: CanvasSize, ed: Editor): void {
  const z = ed.zoom();
  const [px, py] = ed.pan();
  const doc = ed.current();
  cx.strokeStyle = token("border");
  cx.lineWidth = 1;
  cx.strokeRect(px - 0.5, py - 0.5, doc.width * z + 1, doc.height * z + 1);
  const tool = ed.tool();
  const dr = ed.drag();
  if (dr !== null && spans(tool) && tool !== "crop") {
    const a = ed.toScreen(dr.start);
    const b = ed.toScreen(dr.now);
    cx.strokeStyle = token(SWATCH_TOKEN[ed.swatch() % SWATCH_TOKEN.length]);
    cx.lineWidth = Math.max(ed.size() * z, 1);
    cx.lineCap = "round";
    cx.beginPath();
    if (tool === "line") {
      cx.moveTo(a[0], a[1]);
      cx.lineTo(b[0], b[1]);
    } else if (tool === "rect") {
      cx.rect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]));
    } else {
      cx.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, Math.PI * 2);
    }
    cx.stroke();
  }
  const span = cropSpan(ed);
  if (span !== null) {
    const a = ed.toScreen(span[0]);
    const b = ed.toScreen(span[1]);
    const [x0, y0] = [Math.min(a[0], b[0]), Math.min(a[1], b[1])];
    const [x1, y1] = [Math.max(a[0], b[0]), Math.max(a[1], b[1])];
    cx.fillStyle = withAlpha(token("background"), 0.6);
    cx.fillRect(0, 0, size.width, y0);
    cx.fillRect(0, y1, size.width, size.height - y1);
    cx.fillRect(0, y0, x0, y1 - y0);
    cx.fillRect(x1, y0, size.width - x1, y1 - y0);
    cx.strokeStyle = token("foreground");
    cx.lineWidth = 1;
    cx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  }
}

function label(ed: Editor): { x: number; y: number; text: string } {
  return cropLabel(ed) ?? { x: 0, y: 0, text: "" };
}

function cropLabel(ed: Editor): { x: number; y: number; text: string } | null {
  const span = cropSpan(ed);
  if (span === null) return null;
  const z = ed.zoom();
  const a = ed.toScreen(span[0]);
  const b = ed.toScreen(span[1]);
  const x0 = Math.min(a[0], b[0]);
  const y0 = Math.min(a[1], b[1]);
  const w = Math.round(Math.abs(b[0] - a[0]) / z);
  const h = Math.round(Math.abs(b[1] - a[1]) / z);
  return { x: x0 + 2, y: Math.max(y0 - 18, 0), text: `${w} × ${h}` };
}

const STAGE_MIN = 440;
const STAGE_PHONE = 320;
const STAGE_CHROME = 400;

function stageHeight(): number {
  return platform.desktop ? Math.max(STAGE_MIN, windowSize().height - STAGE_CHROME) : STAGE_PHONE;
}

export function Stage(props: { ed: Editor }) {
  const { ed } = props;
  let pending = 0;
  effect(() => {
    const a = ed.adjust();
    const n = pending + 1;
    pending = n;
    if (isIdentity(a)) {
      ed.settled.set(a);
      return;
    }
    setTimeout(() => {
      if (pending === n) ed.settled.set(a);
    }, 120);
  });
  effect(() => {
    ed.redraw();
  });
  return (
    <DrawingArea
      testID="editor-stage"
      class="relative w-full"
      style={{ height: stageHeight() }}
      onLayout={({ bounds }) => {
        const next: Pt = [bounds.size.width, bounds.size.height];
        const current = ed.stage();
        if (current[0] !== next[0] || current[1] !== next[1]) {
          ed.stage.set(next);
          ed.fit();
        }
      }}
    >
      <Image
        src={pngUrl(ed.shown())}
        style={{
          position: "absolute",
          left: ed.pan()[0],
          top: ed.pan()[1],
          width: ed.shown().width * ed.zoom(),
          height: ed.shown().height * ed.zoom(),
          pointerEvents: "none",
        }}
      />
      <Canvas
        testID="editor-canvas"
        accessibilityLabel="Image document"
        class="absolute inset-0"
        draw={(cx, size) => drawOverlay(cx, size, ed)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => ed.press([e.locationX, e.locationY])}
        onResponderMove={(e) => ed.moved([e.locationX, e.locationY])}
        onResponderRelease={() => ed.release()}
        onResponderTerminate={() => ed.release()}
      />
      <If when={cropLabel(ed) !== null}>
        <View class="absolute" style={{ left: label(ed).x, top: label(ed).y, pointerEvents: "none" }}>
          <Label>{label(ed).text}</Label>
        </View>
      </If>
    </DrawingArea>
  );
}

