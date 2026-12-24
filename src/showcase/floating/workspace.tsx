import { Text, View, cleanup, signal, token, windowSize } from "nsh";
import { t } from "nsh/i18n";
import { frost } from "../../ui/Glass";
import { PaintCanvas } from "./paint";
import { FloatingPalette } from "./palette";
import { PALETTE_IDS, layoutPalette } from "./state";
import type { Floating } from "./state";
import * as design from "../../ui/Design";

export function compact(): boolean {
  return windowSize().width < 640;
}

function cursorText(at: { x: number; y: number } | null): string {
  return at === null ? "x – · y –" : `x ${at.x.toFixed(0)} · y ${at.y.toFixed(0)}`;
}

function Hud(props: { f: Floating }) {
  const { f } = props;
  const rate = signal(0);
  const timer = setInterval(() => {
    rate.set(f.repaints.count);
    f.repaints.count = 0;
  }, 1000);
  cleanup(() => clearInterval(timer));
  return (
    <View
      class="absolute flex-row gap-3 rounded-full px-2 py-1"
      style={[{ left: design.demo.overlayInset, bottom: design.demo.overlayInset, zIndex: 100, pointerEvents: "none" }, frost(token("foreground"))]}
    >
      <Text testID="floating-cursor" class="text-xs" style={{ color: token("background") }}>
        {cursorText(f.cursor())}
      </Text>
      <Text testID="floating-rate" class="text-xs" style={{ color: token("background") }}>
        {t("floating.repaints", { n: rate() })}
      </Text>
    </View>
  );
}

export function Workspace(props: { f: Floating }) {
  const { f } = props;
  return (
    <View
      testID="floating-workspace"
      class="relative w-full overflow-hidden rounded-(--radius) border border-border bg-background"
      style={{ height: compact() ? 380 : 520 }}
      onLayout={({ bounds }) => f.area.set({ w: bounds.size.width, h: bounds.size.height })}
      onMouseMove={(e) => f.cursor.set({ x: e.position.x, y: e.position.y })}
    >
      <PaintCanvas f={f} />
      {PALETTE_IDS.map((id) => (
        <If when={!compact() && !f.isPopped(id) && layoutPalette(f.layout(), id).open}>
          <FloatingPalette f={f} id={id} />
        </If>
      ))}
      <Hud f={f} />
    </View>
  );
}
