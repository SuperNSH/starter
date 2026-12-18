import type { CanvasRenderingContext2D } from "nsh";
import { Canvas, signal, token } from "nsh";
import type { CanvasTextAlign, JSX } from "nsh";
import { t } from "nsh/i18n";
import photo from "../../../assets/canvas/photo.png";
import { withAlpha } from "../../ui/Tokens";
import { Caption, Demo } from "./parts";

const SIZES = [14, 20, 28];
export const TEXT_ROW = 26 + (SIZES[0] + SIZES[1] + SIZES[2]) * 1.5 + 14;
export const TEXT_HEIGHT = 180;
export const IMAGE_HEIGHT = 300;

export function outlineFits(height: number): boolean {
  return height > TEXT_ROW + 40;
}

export function cropFits(width: number, height: number): boolean {
  const w = photo.size.width;
  const h = photo.size.height;
  return width >= w + 24 && height >= 12 + h * 3 + 28 + h;
}

export function drawText(cx: CanvasRenderingContext2D, width: number, height: number): void {
  let baseline = 26;
  for (const size of SIZES) {
    cx.strokeStyle = withAlpha(token("border"), 0.6);
    cx.lineWidth = 1;
    cx.beginPath();
    cx.moveTo(12, baseline);
    cx.lineTo(width - 12, baseline);
    cx.stroke();
    cx.font = size + "px system-ui";
    cx.fillStyle = token("foreground");
    cx.textAlign = "left";
    cx.textBaseline = "alphabetic";
    cx.fillText(size + " pt on the rule", 12, baseline);
    baseline += size * 1.5;
  }
  const anchors: [CanvasTextAlign, number][] = [
    ["left", 12],
    ["center", width / 2],
    ["right", width - 12],
  ];
  cx.font = "16px system-ui";
  cx.fillStyle = token("chart-2");
  cx.textBaseline = "middle";
  for (const [align, x] of anchors) {
    cx.textAlign = align;
    cx.fillText("aligned", x, TEXT_ROW);
  }
  if (outlineFits(height)) {
    cx.font = "26px system-ui";
    cx.strokeStyle = token("chart-1");
    cx.lineWidth = 1;
    cx.textAlign = "center";
    cx.textBaseline = "middle";
    cx.strokeText("outlined", width / 2, TEXT_ROW + 38);
  }
}

export function TextOnCanvas(): JSX.Element {
  const canvasWidth = signal(0);
  return (
    <Demo title={t("canvas.text.title")} subtitle={t("canvas.text.subtitle")}>
      <Canvas
        testID="canvas-text"
        accessibilityLabel="Text specimen"
        class="rounded-lg border border-border bg-muted"
        style={{ height: TEXT_HEIGHT }}
        draw={(cx, size) => drawText(cx, canvasWidth() > 0 ? canvasWidth() : size.width, size.height)}
        onLayout={(e) => canvasWidth.set(e.bounds.size.width)}
      />
      <Caption testID="canvas-text-note" text={() => t("canvas.text.note")} />
    </Demo>
  );
}

export function drawImage(cx: CanvasRenderingContext2D, width: number, height: number): void {
  const w = photo.size.width;
  const h = photo.size.height;
  cx.strokeStyle = token("border");
  cx.lineWidth = 1;
  cx.strokeRect(12, 12, w, h);
  cx.drawImage(photo, 12, 12, w, h);
  if (width >= w * 2 + 24) {
    cx.strokeRect(12, 12 + h + 14, w * 2, h * 2);
    cx.drawImage(photo, 12, 12 + h + 14, w * 2, h * 2);
  }
  if (cropFits(width, height)) {
    const top = 12 + h * 3 + 28;
    cx.strokeRect(12, top, w, h);
    cx.drawImage(photo, w / 2, 0, w / 2, h, 12, top, w, h);
  }
}

export function ImageOnCanvas(): JSX.Element {
  const width = signal(0);
  const height = signal(0);
  return (
    <Demo title={t("canvas.image.title")} subtitle={t("canvas.image.subtitle")}>
      <Canvas
        testID="canvas-image"
        accessibilityLabel="Image specimen"
        class="rounded-lg border border-border bg-muted"
        style={{ height: IMAGE_HEIGHT }}
        draw={(cx, size) => drawImage(cx, size.width, size.height)}
        onLayout={(e) => {
          width.set(e.bounds.size.width);
          height.set(e.bounds.size.height);
        }}
      />
      <Caption
        testID="canvas-image-note"
        text={() => t("canvas.image.note", { w: Math.round(width()), h: Math.round(height()) })}
      />
    </Demo>
  );
}
