import { Canvas, Text, token, View } from "nsh";
import type { Accessor, CanvasRenderingContext2D, JSX } from "nsh";
import type { WidgetSize } from "./catalog";

const TAU = Math.PI * 2;

export function hms(ms: number): [number, number, number] {
  const seconds = ((Math.floor(ms / 1000) % 86400) + 86400) % 86400;
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60];
}

export function digital(ms: number): string {
  const [h, m, s] = hms(ms);
  return [h, m, s].map((part) => String(part).padStart(2, "0")).join(":");
}

export function handAngles(ms: number): [number, number, number] {
  const [h, m, s] = hms(ms);
  const minutes = m + s / 60;
  const hours = (h % 12) + minutes / 60;
  return [(hours / 12) * TAU, (minutes / 60) * TAU, (s / 60) * TAU];
}

function hand(cx: CanvasRenderingContext2D, centre: number, angle: number, length: number, width: number, ink: string): void {
  const a = angle - TAU / 4;
  cx.strokeStyle = ink;
  cx.lineWidth = width;
  cx.lineCap = "round";
  cx.beginPath();
  cx.moveTo(centre, centre);
  cx.lineTo(centre + Math.cos(a) * length, centre + Math.sin(a) * length);
  cx.stroke();
}

function drawFace(cx: CanvasRenderingContext2D, side: number, ms: number): void {
  const foreground = token("foreground");
  const muted = token("muted-foreground");
  const accent = token("primary");
  const c = side / 2;
  const r = Math.max(0, side / 2 - 4);
  cx.clearRect(0, 0, side, side);
  cx.strokeStyle = token("border");
  cx.lineWidth = 2;
  cx.beginPath();
  cx.arc(c, c, r, 0, TAU);
  cx.stroke();
  for (let mark = 0; mark < 60; mark++) {
    const a = (mark / 60) * TAU;
    const major = mark % 5 === 0;
    const inner = r * (major ? 0.82 : 0.9);
    cx.strokeStyle = major ? foreground : muted;
    cx.lineWidth = major ? 2 : 1;
    cx.beginPath();
    cx.moveTo(c + Math.sin(a) * inner, c - Math.cos(a) * inner);
    cx.lineTo(c + Math.sin(a) * r * 0.96, c - Math.cos(a) * r * 0.96);
    cx.stroke();
  }
  const [h, m, s] = handAngles(ms);
  hand(cx, c, h, r * 0.5, 4, foreground);
  hand(cx, c, m, r * 0.75, 3, foreground);
  hand(cx, c, s, r * 0.85, 1.5, accent);
  cx.fillStyle = accent;
  cx.beginPath();
  cx.arc(c, c, 3.5, 0, TAU);
  cx.fill();
}

export interface ClockWidgetProps {
  now: Accessor<number>;
  size: Accessor<WidgetSize>;
}

export function ClockWidget(props: ClockWidgetProps): JSX.Element {
  const side = (): number => (props.size() === "L" ? 180 : 112);
  return (
    <View class="flex-1 flex-row items-center justify-center gap-4">
      <Canvas
        style={{ width: side(), height: side() }}
        accessibilityLabel={`Analog clock, ${digital(props.now())}`}
        draw={(cx) => drawFace(cx, side(), props.now())}
      />
      {props.size() !== "S" ? (
        <View class="flex-col gap-1">
          <Text testID="system-clock-digital" class="text-2xl font-semibold tabular-nums text-foreground">
            {digital(props.now())}
          </Text>
          <Text class="text-xs text-muted-foreground">UTC</Text>
        </View>
      ) : null}
    </View>
  );
}
