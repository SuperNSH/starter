import type { CanvasRenderingContext2D } from "nsh";
import { batch, Canvas, effect, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { withAlpha } from "../../ui/Tokens";
import { Stage } from "../../ui/Layout";
import { Caption, Controls, Demo, seriesColor, ToolButton } from "./parts";

export const DOTS = 48;
const PERIOD = 16;
const HEIGHT = 180;

export interface Dot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  series: number;
}

export function seededDots(): Dot[] {
  let state = 0x9e3779b9 >>> 0;
  const next = (modulo: number): number => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return (state >>> 8) % modulo;
  };
  const dots: Dot[] = [];
  for (let i = 0; i < DOTS; i++) {
    const x = 20 + next(300);
    const y = 16 + next(140);
    const vx = (0.4 + next(30) * 0.05) * (next(2) === 0 ? 1 : -1);
    const vy = (0.4 + next(30) * 0.05) * (next(2) === 0 ? 1 : -1);
    const r = 3 + next(5);
    dots.push({ x, y, vx, vy, r, series: i % 3 });
  }
  return dots;
}

export function tickField(dots: Dot[], width: number, height: number): Dot[] {
  return dots.map((d) => {
    let { x, y, vx, vy } = d;
    x += vx;
    y += vy;
    if (x < d.r && vx < 0) {
      x = d.r;
      vx = -vx;
    }
    const right = Math.max(width - d.r, d.r);
    if (x > right && vx > 0) {
      x = right;
      vx = -vx;
    }
    if (y < d.r && vy < 0) {
      y = d.r;
      vy = -vy;
    }
    const bottom = Math.max(height - d.r, d.r);
    if (y > bottom && vy > 0) {
      y = bottom;
      vy = -vy;
    }
    return { ...d, x, y, vx, vy };
  });
}

export function drawField(cx: CanvasRenderingContext2D, dots: Dot[]): void {
  for (const d of dots) {
    cx.fillStyle = withAlpha(seriesColor(d.series), 0.85);
    cx.beginPath();
    cx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    cx.closePath();
    cx.fill();
  }
}

export function ParticleField(): JSX.Element {
  const dots = signal<Dot[]>(seededDots());
  const playing = signal(true);
  const tick = signal(0);
  let fieldWidth = 0;
  effect(() => {
    if (!playing()) return;
    const id = setInterval(() => {
      tick.set(tick() + 1);
      dots.set(tickField(dots(), fieldWidth, HEIGHT));
    }, PERIOD);
    return () => clearInterval(id);
  });
  return (
    <Demo title={t("canvas.particles.title")}>
      <Stage>
        <Canvas
          testID="particle-field"
          accessibilityLabel="Particle field"
          style={{ height: HEIGHT }}
          draw={(cx) => drawField(cx, dots())}
          onLayout={(e) => {
            fieldWidth = e.bounds.size.width;
          }}
        />
      </Stage>
      <Controls>
        <View class="flex-row gap-2">
          <ToolButton
            testID="particles-toggle"
            label={() => t(playing() ? "canvas.action.pause" : "canvas.action.play")}
            onPress={() => playing.set(!playing())}
          />
          <ToolButton
            testID="particles-reset"
            label={() => t("canvas.action.reset")}
            onPress={() =>
              batch(() => {
                dots.set(seededDots());
                tick.set(0);
              })
            }
          />
        </View>
        <Caption testID="particles-readout" text={() => t("canvas.particles.readout", { dots: dots().length, tick: tick() })} />
      </Controls>
    </Demo>
  );
}
