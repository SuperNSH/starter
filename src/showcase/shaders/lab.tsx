import { Shader, effect, signal, token, View, computed } from "nsh";
import { Shaders } from "starter-native";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { ChoiceButton } from "../../ui/Button";
import { TabBar } from "../../ui/Tabs";
import { Stage } from "../../ui/Layout";
import { ErrorState } from "../../ui/States";
import { Caption, Label } from "../../ui/Text";
import { DEMOS } from "./demos";
import { FieldGrid } from "../../ui/Columns";
import { Action, Readout, ShaderSection, SliderRow, Switch } from "./widgets";
import type { Vec } from "../../store/viewport";
import * as design from "../../ui/Design";

const TICK_MS = 16;
const SPEEDS: [number, string][] = [
  [0.25, "0.25×"],
  [0.5, "0.5×"],
  [1, "1×"],
  [2, "2×"],
  [4, "4×"],
];
const DEMO_KEYS = ["shaders.demo.plasma", "shaders.demo.fractal", "shaders.demo.ripple", "shaders.demo.raymarch"] as const;

export interface Lab {
  demo: Signal<number>;
  time: Signal<number>;
  playing: Signal<boolean>;
  speed: Signal<number>;
  scale: Signal<number>;
  swirl: Signal<number>;
  iterations: Signal<number>;
  julia: Signal<boolean>;
  center: Signal<Vec>;
  zoom: Signal<number>;
  pointer: Signal<Vec>;
  amplitude: Signal<number>;
  rings: Signal<number>;
  blend: Signal<number>;
  light: Signal<number>;
  size: Signal<Vec>;
  last: Signal<Vec>;
}

export function paramsOf(lab: Lab, i: number): [number, number] {
  switch (i) {
    case 0:
      return [lab.scale(), (lab.swirl() / 100) * 3];
    case 1:
      return [lab.iterations(), lab.julia() ? 1 : 0];
    case 2:
      return [lab.amplitude() / 100, lab.rings()];
    default:
      return [(lab.blend() / 100) * 0.8, (lab.light() * Math.PI) / 180];
  }
}

function uniformsOf(lab: Lab, i: number): Record<string, number | string | number[]> {
  const [a, b] = paramsOf(lab, i);
  const c = lab.center();
  const p = lab.pointer();
  return {
    tint_a: token("chart-1"),
    tint_b: token("chart-2"),
    time: lab.time(),
    a,
    b,
    center: [c[0], c[1]],
    zoom: lab.zoom(),
    pointer: [p[0], p[1]],
  };
}

function touch(lab: Lab, at: Vec, start: boolean): void {
  const [w, h] = lab.size();
  const uv: Vec = [Math.min(Math.max(at[0] / Math.max(w, 1), 0), 1), Math.min(Math.max(at[1] / Math.max(h, 1), 0), 1)];
  const last = lab.last();
  if (lab.demo() === 1 && !start) {
    const unit = 3 / lab.zoom() / Math.max(h, 1);
    const c = lab.center();
    lab.center.set([c[0] - (at[0] - last[0]) * unit, c[1] - (at[1] - last[1]) * unit]);
  } else if (lab.demo() === 2) {
    lab.pointer.set(uv);
  }
  lab.last.set(at);
}

function LabStage(props: { lab: Lab; index: number }): JSX.Element {
  const demo = DEMOS[props.index] ?? DEMOS[0];
  const lab = props.lab;
  const name = (): string => t(DEMO_KEYS[props.index] ?? DEMO_KEYS[0]);
  const failure = Shaders.check(demo?.source ?? "");
  if (failure !== null) {
    return (
      <Stage class="items-center justify-center" style={{ height: design.sized(design.showcase.lab) }}>
        <ErrorState message={t("shaders.not_compiled", { name: name(), error: failure.message })} />
      </Stage>
    );
  }
  return (
    <Stage>
      <Shader
        testID="shader-stage"
        accessibilityLabel={name()}
        source={demo?.source ?? ""}
        uniforms={uniformsOf(lab, props.index)}
        class="p-3"
        style={{ height: design.sized(design.showcase.lab) }}
        onLayout={(e) => lab.size.set([e.bounds.size.width, e.bounds.size.height])}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => {
          touch(lab, [e.locationX, e.locationY], true);
          return true;
        }}
        onResponderMove={(e) => touch(lab, [e.locationX, e.locationY], false)}
      >
        <Label>{name() + " · WGSL"}</Label>
      </Shader>
    </Stage>
  );
}

function Params(props: { lab: Lab; index: number }): JSX.Element {
  const lab = props.lab;
  if (props.index === 0) {
    return (
      <View class="gap-3">
        <FieldGrid>
          <SliderRow label={t("shaders.scale")} value={lab.scale} min={1} max={20} />
          <SliderRow label={t("shaders.swirl")} value={lab.swirl} min={0} max={100} />
        </FieldGrid>
      </View>
    );
  }
  if (props.index === 1) {
    const view = computed(() => {
      const c = lab.center();
      return t("shaders.view", {
        set: lab.julia() ? t("shaders.fractal.julia") : t("shaders.fractal.mandelbrot"),
        x: c[0].toFixed(3),
        y: c[1].toFixed(3),
        zoom: lab.zoom().toFixed(1),
      });
    });
    return (
      <View class="gap-3">
        <SliderRow label={t("shaders.iterations")} value={lab.iterations} min={16} max={256} />
        <Switch label={t("shaders.julia_set")} checked={() => lab.julia()} onChange={(v) => lab.julia.set(v)} />
        <View class="flex-row flex-wrap gap-2">
          <Action label={() => t("shaders.zoom_out")} onPress={() => lab.zoom.set(Math.max(lab.zoom() / 1.5, 0.2))} />
          <Action label={() => t("shaders.zoom_in")} onPress={() => lab.zoom.set(Math.min(lab.zoom() * 1.5, 5000))} />
          <Action
            label={() => t("shaders.reset_view")}
            onPress={() => {
              lab.center.set([-0.5, 0]);
              lab.zoom.set(1);
            }}
          />
        </View>
        <Readout testID="shaders-view" text={() => view()} />
      </View>
    );
  }
  if (props.index === 2) {
    return (
      <View class="gap-3">
        <FieldGrid>
          <SliderRow label={t("shaders.amplitude")} value={lab.amplitude} min={0} max={100} />
          <SliderRow label={t("shaders.rings")} value={lab.rings} min={5} max={60} />
        </FieldGrid>
        <Readout
          testID="shaders-pointer"
          text={() => t("shaders.touch_at", { x: lab.pointer()[0].toFixed(2), y: lab.pointer()[1].toFixed(2) })}
        />
      </View>
    );
  }
  return (
    <View class="gap-3">
      <FieldGrid>
        <SliderRow label={t("shaders.blend")} value={lab.blend} min={0} max={100} />
        <SliderRow label={t("shaders.light")} value={lab.light} min={0} max={360} />
      </FieldGrid>
    </View>
  );
}

function Transport(props: { lab: Lab; clock: () => string }): JSX.Element {
  const lab = props.lab;
  return (
    <View class="gap-2">
      <View class="flex-row flex-wrap items-center gap-2">
        <View testID="shaders-play">
          <Action label={() => t(lab.playing() ? "shaders.pause" : "shaders.play")} onPress={() => lab.playing.set(!lab.playing())} />
        </View>
        <Action label={() => t("shaders.restart")} onPress={() => lab.time.set(0)} />
        <Readout testID="shaders-clock" text={() => props.clock()} />
      </View>
      <View class="flex-row flex-wrap gap-2">
        {SPEEDS.map(([v, name]) => (
          <ChoiceButton name={name} selected={lab.speed() === v} onPress={() => lab.speed.set(v)}>
            {name}
          </ChoiceButton>
        ))}
      </View>
    </View>
  );
}

export function ShaderLab(): JSX.Element {
  const lab: Lab = {
    demo: signal(0),
    time: signal(0),
    playing: signal(true),
    speed: signal(1),
    scale: signal(6),
    swirl: signal(30),
    iterations: signal(96),
    julia: signal(false),
    center: signal<Vec>([-0.5, 0]),
    zoom: signal(1),
    pointer: signal<Vec>([0.5, 0.5]),
    amplitude: signal(60),
    rings: signal(30),
    blend: signal(30),
    light: signal(45),
    size: signal<Vec>([0, 0]),
    last: signal<Vec>([0, 0]),
  };
  effect(() => {
    if (!lab.playing()) return;
    const id = setInterval(() => lab.time.set(lab.time() + (TICK_MS / 1000) * lab.speed()), TICK_MS);
    return () => clearInterval(id);
  });
  const clock = computed(() => {
    const speed = SPEEDS.find((s) => s[0] === lab.speed())?.[1] ?? "";
    const state = t(lab.playing() ? "shaders.playing" : "shaders.paused");
    return t("shaders.lab.clock", { time: lab.time().toFixed(1), speed, state });
  });
  return (
    <ShaderSection title={t("shaders.lab.title")}>
      <View class="gap-3">
        <TabBar selected={() => lab.demo()} labels={DEMO_KEYS.map((key) => t(key))} onSelect={(i) => lab.demo.set(i)} />
        {DEMOS.map((_, i) => (
          <If when={lab.demo() === i}>
            <LabStage lab={lab} index={i} />
          </If>
        ))}
        <If when={DEMOS[lab.demo()]?.about}>{(about) => <Caption>{t(about())}</Caption>}</If>
        <Transport lab={lab} clock={clock} />
        {DEMOS.map((_, i) => (
          <If when={lab.demo() === i}>
            <Params lab={lab} index={i} />
          </If>
        ))}
      </View>
    </ShaderSection>
  );
}
