import type { CanvasRenderingContext2D } from "nsh";
import { Canvas, effect, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { withAlpha } from "../../ui/Tokens";
import { Stage } from "../../ui/Layout";
import { Caption, Controls, Demo, ToolButton } from "./parts";

const BARS = 48;
const PERIOD = 33;

export function barHeight(i: number, tick: number): number {
  const phase = tick * 0.09;
  const a = Math.sin(i * 0.42 + phase);
  const b = Math.sin(i * 0.13 - phase * 0.62);
  return 0.18 + (0.72 * (0.55 * a + 0.45 * b + 1)) / 2;
}

export function drawSweep(cx: CanvasRenderingContext2D, width: number, height: number, tick: number): void {
  const step = width / BARS;
  const barWidth = Math.max(step * 0.62, 1);
  for (let i = 0; i < BARS; i++) {
    const level = barHeight(i, tick);
    const h = level * (height - 6);
    cx.fillStyle = withAlpha(token("chart-1"), 0.35 + 0.65 * level);
    cx.beginPath();
    cx.roundRect(i * step + (step - barWidth) / 2, height - h, barWidth, h, barWidth / 2);
    cx.fill();
  }
}

export function FrameLoop(): JSX.Element {
  const tick = signal(0);
  const playing = signal(true);
  effect(() => {
    if (!playing()) return;
    const id = setInterval(() => tick.set(tick() + 1), PERIOD);
    return () => clearInterval(id);
  });
  return (
    <Demo title={t("canvas.frame_loop.title")}>
      <Stage>
        <Canvas
          testID="sweep"
          accessibilityLabel="Animated sweep"
          style={{ height: 140 }}
          draw={(cx, size) => drawSweep(cx, size.width, size.height, tick())}
        />
      </Stage>
      <Controls>
        <View class="flex-row gap-2">
          <ToolButton
            testID="sim-toggle"
            label={() => t(playing() ? "canvas.action.pause" : "canvas.action.play")}
            onPress={() => playing.set(!playing())}
          />
          <ToolButton testID="frame-loop-reset" label={() => t("canvas.action.reset")} onPress={() => tick.set(0)} />
        </View>
        <Caption testID="tick-count" text={() => t("canvas.tick", { n: tick() })} />
      </Controls>
    </Demo>
  );
}
