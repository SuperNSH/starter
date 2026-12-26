import { Canvas, computed, token, View } from "nsh";
import type { CanvasRenderingContext2D, JSX } from "nsh";
import { withAlpha } from "../../ui/Tokens";
import { Density, COLS, ROWS, densityOf, project, projectionOf, unproject } from "./minimap";
import type { Stage } from "./state";
import { Camera, Vec, visibleRect } from "../../store/viewport";
import { popoverGround } from "../../ui/Glass";
import { GlassPanel } from "../../ui/LiquidGlass";
import * as design from "../../ui/Design";

function paint(cx: CanvasRenderingContext2D, d: Density, cam: Camera, view: Vec, frame: Vec): void {
  const proj = projectionOf(d, cam, view, frame);
  const tint = token("chart-1");
  cx.clearRect(0, 0, frame[0], frame[1]);
  if (d.max > 0) {
    const bw = d.world.w / COLS;
    const bh = d.world.h / ROWS;
    d.counts.forEach((n, i) => {
      if (n === 0) return;
      const col = i % COLS;
      const row = Math.floor(i / COLS);
      const a = project(proj, [d.world.x + col * bw, d.world.y + row * bh]);
      cx.fillStyle = withAlpha(tint, 0.2 + 0.8 * Math.sqrt(n / d.max));
      cx.fillRect(a[0], a[1], Math.max(bw * proj.scale, 1), Math.max(bh * proj.scale, 1));
    });
  }
  const seen = visibleRect(cam, view);
  const a = project(proj, [seen.x, seen.y]);
  const b = project(proj, [seen.x + seen.w, seen.y + seen.h]);
  cx.fillStyle = withAlpha(token("foreground"), 0.08);
  cx.fillRect(a[0], a[1], Math.max(b[0] - a[0], 3), Math.max(b[1] - a[1], 3));
  cx.strokeStyle = token("foreground");
  cx.lineWidth = 1.5;
  cx.strokeRect(a[0], a[1], Math.max(b[0] - a[0], 3), Math.max(b[1] - a[1], 3));
}

export function Minimap(props: { stage: Stage; frame: () => Vec }): JSX.Element {
  const stage = props.stage;
  const frame = props.frame;
  const density = computed(() => {
    stage.rev();
    return densityOf(stage.board());
  });
  const jump = (m: Vec): void => {
    const proj = projectionOf(density(), stage.camera(), stage.view(), frame());
    stage.centerOn(unproject(proj, m));
  };
  return (
    <View
      class="overflow-hidden rounded-(--radius-overlay) border border-border shadow-overlay"
      style={[popoverGround(), { width: frame()[0], height: frame()[1] }]}
    >
      <GlassPanel surface="popover" radius={design.radius.overlay} />
      <Canvas
        testID="ic-minimap"
        accessibilityLabel="Minimap"
        style={{ width: frame()[0], height: frame()[1] }}
        draw={(cx) => {
          const d = density();
          paint(cx, d, stage.camera(), stage.view(), frame());
        }}
        onPress={(e) => jump([e.position.x, e.position.y])}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => {
          jump([e.locationX, e.locationY]);
          return true;
        }}
        onResponderMove={(e) => jump([e.locationX, e.locationY])}
      />
    </View>
  );
}

