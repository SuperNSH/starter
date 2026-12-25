import type { CanvasRenderingContext2D } from "nsh";
import { batch, Canvas, effect, signal, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import type { TranslationKey } from "nsh/i18n";
import { withAlpha } from "../../ui/Tokens";
import { canvasFont } from "../../ui/Fonts";
import { Stage } from "../../ui/Layout";
import { Caption, Controls, Demo, seriesColor } from "./parts";
import type { Vec } from "./world";

const CARD: Vec = [88, 36];
const CARDS: { key: TranslationKey; x: number; y: number }[] = [
  { key: "canvas.collab.card.plan", x: 116, y: 120 },
  { key: "canvas.collab.card.draft", x: 30, y: 40 },
  { key: "canvas.collab.card.ship", x: 200, y: 200 },
];
const PEERS = 2;
const ORBIT_PERIOD = 240;
const PERIOD = 33;
const HEIGHT = 280;

export function peerAt(peer: number, tick: number, width: number, height: number): Vec {
  const angle = (tick / ORBIT_PERIOD) * Math.PI * 2 + peer * 2.1;
  const rx = Math.max(width, 120) / 2 - 24;
  const ry = Math.max(height, 80) / 2 - 24;
  return [width / 2 + rx * Math.cos(angle + peer), height / 2 + ry * Math.sin(angle * 1.3)];
}

export function peerDrift(tick: number): number {
  return Math.sin(tick / 60) * 10;
}

export function cardOrigin(index: number, cards: Vec[], tick: number): Vec {
  const base = cards[index] ?? [0, 0];
  return index === 1 ? [base[0] + peerDrift(tick), base[1]] : base;
}

export function cardAt(world: Vec, cards: Vec[], tick: number): number | null {
  for (let i = cards.length - 1; i >= 0; i--) {
    const [x, y] = cardOrigin(i, cards, tick);
    if (world[0] >= x && world[0] <= x + CARD[0] && world[1] >= y && world[1] <= y + CARD[1]) return i;
  }
  return null;
}

export function drawBoard(cx: CanvasRenderingContext2D, cards: Vec[], selected: number | null, tick: number, width: number, height: number): void {
  CARDS.forEach((card, i) => {
    const [x, y] = cardOrigin(i, cards, tick);
    const picked = selected === i;
    cx.fillStyle = token("background");
    cx.strokeStyle = picked ? seriesColor(0) : withAlpha(token("muted-foreground"), 0.5);
    cx.lineWidth = picked ? 2 : 1;
    cx.beginPath();
    cx.roundRect(x, y, CARD[0], CARD[1], 8);
    cx.fill();
    cx.stroke();
    cx.font = canvasFont(12);
    cx.textAlign = "center";
    cx.textBaseline = "middle";
    cx.fillStyle = token("foreground");
    cx.fillText(t(card.key), x + CARD[0] / 2, y + CARD[1] / 2);
  });
  for (let peer = 0; peer < PEERS; peer++) {
    const [x, y] = peerAt(peer, tick, width, height);
    const color = seriesColor(peer);
    cx.strokeStyle = color;
    cx.lineWidth = 2;
    cx.beginPath();
    cx.arc(x, y, 7, 0, Math.PI * 2);
    cx.closePath();
    cx.stroke();
    cx.font = canvasFont(12);
    cx.fillStyle = color;
    cx.textAlign = "left";
    cx.textBaseline = "top";
    cx.fillText("peer " + (peer + 1), x + 10, y - 4);
  }
}

export function SharedBoard(): JSX.Element {
  const cards = signal<Vec[]>(CARDS.map((c): Vec => [c.x, c.y]));
  const selected = signal<number | null>(null);
  const dragging = signal(false);
  const tick = signal(0);
  const size = signal<Vec>([0, 0]);
  let last: Vec = [0, 0];
  effect(() => {
    const id = setInterval(() => tick.set(tick() + 1), PERIOD);
    return () => clearInterval(id);
  });
  return (
    <Demo title={t("canvas.collab.title")}>
      <Stage>
        <Canvas
          testID="collab-board"
          accessibilityLabel="Shared board"
          style={{ height: HEIGHT }}
          draw={(cx) => drawBoard(cx, cards(), selected(), tick(), size()[0], size()[1])}
          onLayout={(e) => size.set([e.bounds.size.width, e.bounds.size.height])}
          onStartShouldSetResponder={() => true}
          onResponderGrant={(e) => {
            const at: Vec = [e.locationX, e.locationY];
            last = at;
            const hit = cardAt(at, cards(), tick());
            batch(() => {
              selected.set(hit);
              dragging.set(hit !== null);
            });
            return true;
          }}
          onResponderMove={(e) => {
            if (!dragging()) return;
            const at: Vec = [e.locationX, e.locationY];
            const from = last;
            if (from[0] === at[0] && from[1] === at[1]) return;
            last = at;
            const i = selected();
            if (i === null) return;
            const dx = at[0] - from[0];
            const dy = at[1] - from[1];
            cards.update((all) => all.map((c, j): Vec => (j === i ? [c[0] + dx, c[1] + dy] : c)));
          }}
          onResponderRelease={() => dragging.set(false)}
          onResponderTerminate={() => dragging.set(false)}
        />
      </Stage>
      <Controls>
        <Caption testID="collab-note" text={() => t("canvas.collab.note", { peers: PEERS, tick: tick() })} />
        <Caption
          testID="collab-selection"
          text={() => {
            const i = selected();
            return t("canvas.selected", { name: i === null ? t("canvas.none") : t(CARDS[i]?.key ?? "canvas.collab.card.plan") });
          }}
        />
      </Controls>
    </Demo>
  );
}
