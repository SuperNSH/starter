import { Canvas, signal } from "nsh";
import type { JSX } from "nsh";
import { Stage } from "../../ui/Layout";

interface Pointer {
  locationX: number;
  locationY: number;
}
import type { Multiuser } from "./state";
import type { Point } from "./model";
import { cameraOf, paintScene, toWorld } from "./draw";
import type { RemoteCursor } from "./draw";
import { finish, hitTest, TAP_SLOP } from "./board_logic";
import type { Gesture } from "./board_logic";

export function Board(props: { state: Multiuser; height: number }): JSX.Element {
  const { session, sync, changed, pointer } = props.state;
  const area = signal<Point>([0, 0]);
  const gesture = signal<Gesture | null>(null);
  const at = (e: Pointer): { screen: Point; world: Point } => {
    const screen: Point = [e.locationX, e.locationY];
    return { screen, world: toWorld(cameraOf(session, area()), screen) };
  };
  const remotes = (): RemoteCursor[] =>
    sync.remotes.map((r) => ({ name: r.peer.name, color: r.peer.color, cursor: r.cursor }));
  return (
    <Stage>
      <Canvas
        testID="mu-board"
        accessibilityLabel="Shared board"
        onStartShouldSetResponder={() => true}
        style={{ height: props.height }}
        draw={(cx) => {
          props.state.rev();
          paintScene(cx, session, area(), gesture(), remotes());
        }}
        onLayout={(e) => area.set([e.bounds.size.width, e.bounds.size.height])}
        onResponderGrant={(e) => {
          const { screen, world } = at(e);
          pointer.set(world);
          const tool = session.tool;
          const under = hitTest(session.me().items(), world);
          if (tool === "select" || tool === "move") session.selected = under;
          gesture.set({
            tool,
            start: world,
            now: world,
            delta: [0, 0],
            hit: under,
            points: [world],
            moved: false,
            screen,
            camera: session.camera,
          });
          changed();
        }}
        onResponderMove={(e) => {
          const { screen, world } = at(e);
          pointer.set(world);
          const g = gesture();
          if (!g) return;
          const dx = screen[0] - g.screen[0];
          const dy = screen[1] - g.screen[1];
          const moved = g.moved || Math.abs(dx) + Math.abs(dy) > TAP_SLOP;
          const pans = g.tool === "select" || (g.tool === "move" && g.hit === null);
          if (pans) {
            session.follow = null;
            session.camera = [g.camera[0] - dx / session.zoom, g.camera[1] - dy / session.zoom];
            gesture.set({ ...g, moved, screen: g.screen });
            changed();
            return;
          }
          const points = g.tool === "pen" && (g.points[g.points.length - 1]?.[0] !== world[0] || g.points[g.points.length - 1]?.[1] !== world[1])
            ? [...g.points, world]
            : g.points;
          gesture.set({ ...g, moved, delta: [world[0] - g.start[0], world[1] - g.start[1]], now: world, points });
        }}
        onResponderRelease={() => {
          const g = gesture();
          if (g) {
            finish(session, g);
            changed();
          }
          gesture.set(null);
        }}
        onResponderTerminate={() => gesture.set(null)}
      />
    </Stage>
  );
}
