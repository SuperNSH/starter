import { Canvas } from "nsh";
import type { CanvasRenderingContext2D, JSX, ViewRef } from "nsh";
import { paintScene, palette } from "./draw";
import type { Stage } from "./state";
import { Vec, fromCorners, toWorld } from "../../store/viewport";

const KEYS = ["plus", "=", "-", "shift+-", "0", "f", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Delete", "Backspace", "Escape"];
const LINE_PX = 40;

export type WheelEffect = { kind: "zoom"; factor: number } | { kind: "pan"; by: Vec };

export function wheelEffect(delta: Vec, lines: boolean, zoomKey: boolean): WheelEffect {
  if (zoomKey) return { kind: "zoom", factor: lines ? Math.pow(1.1, -delta[1]) : Math.exp(-delta[1] * 0.01) };
  return { kind: "pan", by: lines ? [-delta[0] * LINE_PX, -delta[1] * LINE_PX] : [-delta[0], -delta[1]] };
}

type Drag = { kind: "idle" } | { kind: "pan" } | { kind: "move" } | { kind: "band"; start: Vec };

export function Board(props: { stage: Stage }): JSX.Element {
  const stage = props.stage;
  let boardRef: ViewRef | undefined;
  let drag: Drag = { kind: "idle" };
  let last: Vec = [0, 0];
  let pressedByGesture = false;
  const focus = (): void => boardRef?.focus();

  return (
    <Canvas
      ref={(node: ViewRef) => (boardRef = node)}
      testID="ic-board"
      accessibilityLabel="Note board"
      class="h-full w-full"
      focusable
      captureKeys={KEYS}
      onKeyDown={(e) => {
        stage.key(e.key);
      }}
      draw={(cx: CanvasRenderingContext2D) => {
        stage.rev();
        paintScene(cx, stage.board(), { camera: stage.camera(), size: stage.view(), selection: stage.selection(), band: stage.band() }, palette());
      }}
      onLayout={(e) => stage.resize([e.bounds.size.width, e.bounds.size.height])}
      onStartShouldSetResponder={() => true}
      onResponderGrant={(e) => {
        focus();
        const p: Vec = [e.locationX, e.locationY];
        last = p;
        const w = toWorld(stage.camera(), p);
        const hit = stage.board().hit(w);
        if (hit !== null) {
          if (!stage.selection().includes(hit)) {
            stage.tap(w, e.modifiers.shift);
            pressedByGesture = true;
          }
          drag = { kind: "move" };
        } else if (e.modifiers.shift || stage.tool() === "select") {
          drag = { kind: "band", start: p };
        } else {
          drag = { kind: "pan" };
        }
        return true;
      }}
      onResponderMove={(e) => {
        const p: Vec = [e.locationX, e.locationY];
        const from = last;
        last = p;
        const d: Vec = [p[0] - from[0], p[1] - from[1]];
        if (d[0] === 0 && d[1] === 0) return;
        pressedByGesture = true;
        if (drag.kind === "pan") stage.panBy(d);
        else if (drag.kind === "move") stage.moveSelection(d);
        else if (drag.kind === "band") stage.setBand(fromCorners(drag.start, p));
      }}
      onResponderRelease={(e) => {
        const b = stage.band();
        if (drag.kind === "band" && b) {
          stage.selectBand(b, e.modifiers.shift);
          stage.setBand(null);
        }
        drag = { kind: "idle" };
      }}
      onResponderTerminate={() => {
        stage.setBand(null);
        drag = { kind: "idle" };
      }}
      onPressDown={() => {
        pressedByGesture = false;
      }}
      onPress={(e) => {
        focus();
        const gesture = pressedByGesture;
        pressedByGesture = false;
        const w = toWorld(stage.camera(), [e.position.x, e.position.y]);
        const empty = stage.board().hit(w) === null;
        if (e.clickCount >= 2 && empty) stage.addAt(w);
        else if (!gesture) stage.tap(w, e.modifiers.shift);
      }}
      onWheel={(e) => {
        const at: Vec = [e.position.x, e.position.y];
        const fx = wheelEffect([e.delta.x, e.delta.y], e.deltaMode === "lines", e.modifiers.control || e.modifiers.platform);
        if (fx.kind === "zoom") stage.zoomAt(at, fx.factor);
        else stage.panBy(fx.by);
      }}
      onPinch={(e) => stage.zoomAt([e.position.x, e.position.y], 1 + e.delta)}
    />
  );
}
