import { batch, Canvas, Picker, computed, effect, signal, token, View } from "nsh";
import type { CanvasRenderingContext2D, JSX } from "nsh";
import { t } from "nsh/i18n";
import { TabBar } from "../../ui/Tabs";
import { Stage } from "../../ui/Layout";
import { withAlpha } from "../../ui/Tokens";
import { MODELS, extent, parse } from "./obj";
import type { Parsed } from "./obj";
import { PITCH_LIMIT, project } from "./render";
import type { Face } from "./render";
import { Action, Readout, ShaderSection, SliderRow, Switch } from "./widgets";
import type { Vec } from "../../store/viewport";
import * as design from "../../ui/Design";

export type Source = { kind: "builtin"; at: number } | { kind: "file"; name: string; text: string | null; error: string | null };

const MAX_FILE = 8 * 1024 * 1024;
const START = { yaw: 0.6, pitch: 0.4, distance: 4 };
const MIN_DISTANCE = 3;
const MAX_DISTANCE = 12;
const DRAG_TURN = 0.01;
const SPIN = 0.6;
const WHEEL_ZOOM = 0.1;
const LINE_PX = 40;
const TICK_MS = 16;

const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), hi);

export function meshOf(s: Source): Parsed {
  if (s.kind === "builtin") return parse(MODELS[s.at]?.[1] ?? "");
  if (s.error !== null) return { ok: false, error: s.error };
  return parse(s.text ?? "");
}

export function nameOf(s: Source): string {
  return s.kind === "builtin" ? (MODELS[s.at]?.[0] ?? "") : s.name;
}

export function describe(name: string, p: Parsed): [string, string] {
  if (!p.ok) return [t("shaders.model.not_parsed", { name, error: p.error }), ""];
  const [x, y, z] = extent(p.mesh).map((v) => v.toFixed(2));
  return [
    t("shaders.model.figures", { name, vertices: p.mesh.vertices.length, triangles: p.mesh.triangles.length }),
    t("shaders.model.bounds", { x: x ?? "0", y: y ?? "0", z: z ?? "0" }),
  ];
}

export function drawFaces(cx: CanvasRenderingContext2D, w: number, h: number, faces: Face[], wireframe: boolean): void {
  cx.clearRect(0, 0, w, h);
  const base = token("chart-1");
  const edge = token("foreground");
  cx.lineWidth = 1;
  for (const f of faces) {
    cx.beginPath();
    cx.moveTo(f.points[0][0], f.points[0][1]);
    cx.lineTo(f.points[1][0], f.points[1][1]);
    cx.lineTo(f.points[2][0], f.points[2][1]);
    cx.closePath();
    if (wireframe) {
      cx.strokeStyle = withAlpha(edge, f.front ? 0.9 : 0.25);
      cx.stroke();
    } else {
      const lit = withAlpha(base, Math.min(0.95, 0.35 + 0.75 * f.light));
      cx.fillStyle = lit;
      cx.fill();
      cx.strokeStyle = lit;
      cx.stroke();
    }
  }
}

async function openFile(show: (file: Source) => void): Promise<void> {
  const picked = await Picker.pickFiles({
    multiple: false,
    limit: 1,
    filters: [{ name: "Wavefront OBJ", extensions: ["obj"] }],
    maxSize: MAX_FILE,
  });
  const file = picked[0];
  if (!file) return;
  if (file.status === "tooLarge") {
    show({ kind: "file", name: file.name, text: null, error: t("shaders.model.too_large", { mb: MAX_FILE / 1024 / 1024 }) });
    return;
  }
  try {
    const text = file.file ? await file.file.text() : null;
    show({ kind: "file", name: file.name, text, error: text === null ? t("shaders.model.not_text") : null });
  } catch {
    show({ kind: "file", name: file.name, text: null, error: t("shaders.model.not_text") });
  }
}

export function ModelViewer(): JSX.Element {
  const source = signal<Source>({ kind: "builtin", at: 0 });
  const opened = signal<Source | null>(null);
  const yaw = signal(START.yaw);
  const pitch = signal(START.pitch);
  const distance = signal<number>(START.distance);
  const wireframe = signal(false);
  const spinning = signal(false);
  const size = signal<Vec>([0, 0]);
  const fps = signal(0);
  let last: Vec = [0, 0];
  let painted = 0;
  const mesh = computed(() => meshOf(source()));
  const faces = computed<Face[]>(() => {
    const [w, h] = size();
    const m = mesh();
    if (!m.ok || w <= 0) return [];
    return project(m.mesh, { yaw: yaw(), pitch: pitch(), distance: distance() }, w, h, !wireframe());
  });
  const figures = computed(() => describe(nameOf(source()), mesh()));
  const camera = computed(() => {
    const deg = (r: number): number => ((((r * 180) / Math.PI) % 360) + 360) % 360;
    return t("shaders.model.camera", {
      drawn: faces().length,
      yaw: Math.round(deg(yaw())),
      pitch: Math.round((pitch() * 180) / Math.PI),
      distance: distance().toFixed(1),
    });
  });
  effect(() => {
    const id = setInterval(() => {
      fps.set(painted);
      painted = 0;
    }, 1000);
    return () => clearInterval(id);
  });
  effect(() => {
    if (!spinning()) return;
    const id = setInterval(() => yaw.set(yaw() + SPIN * (TICK_MS / 1000)), TICK_MS);
    return () => clearInterval(id);
  });

  const tabs = (): string[] => {
    const names = MODELS.map((m) => m[0]);
    return opened() === null ? names : [...names, t("shaders.model.file")];
  };
  const pick = (at: number): void => {
    const file = opened();
    source.set(at === MODELS.length && file !== null ? file : { kind: "builtin", at });
  };
  const showFile = (file: Source): void =>
    batch(() => {
      opened.set(file);
      source.set(file);
    });

  return (
    <ShaderSection title={t("shaders.model.title")}>
      <View class="gap-3">
        <View class="flex-row flex-wrap items-center gap-2">
          <TabBar
            selected={() => {
              const s = source();
              return s.kind === "builtin" ? s.at : MODELS.length;
            }}
            labels={tabs()}
            onSelect={pick}
          />
          <Action label={() => t("shaders.model.open")} onPress={() => void openFile(showFile)} />
        </View>
        <Stage>
          <Canvas
            testID="shaders-model-view"
            accessibilityLabel="3D model"
            style={{ height: design.sized(design.showcase.lab) }}
            draw={(cx, s) => {
              painted += 1;
              drawFaces(cx, s.width, s.height, faces(), wireframe());
            }}
            onLayout={(e) => size.set([e.bounds.size.width, e.bounds.size.height])}
            onWheel={(e) => {
              const lines = e.deltaMode === "lines" ? e.delta.y : e.delta.y / LINE_PX;
              distance.set(clamp(distance() * Math.exp(-lines * WHEEL_ZOOM), MIN_DISTANCE, MAX_DISTANCE));
            }}
            onPinch={(e) => distance.set(clamp(distance() / Math.max(1 + e.delta, 0.1), MIN_DISTANCE, MAX_DISTANCE))}
            onStartShouldSetResponder={() => true}
            onResponderGrant={(e) => {
              last = [e.locationX, e.locationY];
              return true;
            }}
            onResponderMove={(e) => {
              const at: Vec = [e.locationX, e.locationY];
              const from = last;
              last = at;
              yaw.set(yaw() + (at[0] - from[0]) * DRAG_TURN);
              pitch.set(clamp(pitch() + (at[1] - from[1]) * DRAG_TURN, -PITCH_LIMIT, PITCH_LIMIT));
            }}
          />
        </Stage>
        <View class="flex-row flex-wrap gap-x-4 gap-y-1">
          <Readout testID="shaders-model" text={() => figures()[0]} />
          <Readout testID="shaders-bounds" text={() => figures()[1]} />
          <Readout testID="shaders-fps" text={() => t("shaders.model.fps", { fps: fps() })} />
          <Readout testID="shaders-camera" text={() => camera()} />
        </View>
        <View class="flex-row flex-wrap gap-4">
          <Switch label={t("shaders.model.wireframe")} checked={() => wireframe()} onChange={(v) => wireframe.set(v)} />
          <Switch label={t("shaders.model.auto_rotate")} checked={() => spinning()} onChange={(v) => spinning.set(v)} />
        </View>
        <View class="flex-row flex-wrap items-end gap-4">
          <View style={{ flexGrow: 1, flexBasis: design.layout.fieldMin, maxWidth: design.layout.fieldMax }}>
            <SliderRow label={t("shaders.model.distance")} value={distance} min={MIN_DISTANCE} max={MAX_DISTANCE} />
          </View>
          <Action
            label={() => t("shaders.model.reset_camera")}
            onPress={() => {
              yaw.set(START.yaw);
              pitch.set(START.pitch);
              distance.set(START.distance);
            }}
          />
        </View>
      </View>
    </ShaderSection>
  );
}
