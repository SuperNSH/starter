import { Shader, shadersAvailable, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Stage } from "../../ui/Layout";
import { SegmentedLabels } from "../../ui/Segmented";
import { ErrorState } from "../../ui/States";
import { Label } from "../../ui/Text";
import { Caption, Demo, ToolButton } from "./parts";
import * as design from "../../ui/Design";

const PACES = [
  { key: "canvas.shader.calm", drift: 0.2 },
  { key: "canvas.shader.steady", drift: 0.7 },
  { key: "canvas.shader.swift", drift: 1.6 },
] as const;

export const AURORA = "struct Uniforms {\n    tint: vec3f,\n    drift: f32,\n}\n\nfn band(uv: vec2f, phase: f32, drift: f32) -> f32 {\n    let w = uv.x * 2.4 + nsh.time * drift + phase;\n    let crest = sin(w) * 0.5 + 0.5;\n    return 1.0 - smoothstep(0.1, 0.85, uv.y - crest * 0.45);\n}\n\nfn shade(uv: vec2f) -> vec4f {\n    let a = band(uv, 0.0, uniforms.drift) * 0.7;\n    let b = band(uv, 1.7, uniforms.drift * 1.4) * 0.5;\n    let glow = clamp(a + b, 0.0, 1.0);\n    return vec4f(uniforms.tint * (0.55 + 0.45 * glow), glow * 0.9);\n}";

export function ShaderDemo(): JSX.Element {
  const paused = signal(false);
  const drift = signal<number>(PACES[1].drift);
  return (
    <Demo title={t("canvas.shader.title")}>
      <If
        when={shadersAvailable()}
        else={
          <Stage class="items-center justify-center" style={{ height: design.showcase.plot }}>
            <ErrorState message={t("canvas.shader.unavailable")} />
          </Stage>
        }
      >
        <>
          <Stage>
            <Shader
              testID="shader-view"
              accessibilityLabel="Aurora shader"
              source={AURORA}
              paused={paused()}
              uniforms={{ tint: token("chart-3"), drift: drift() }}
              style={{ height: design.showcase.plot }}
            >
              <Label class="p-3">{t("canvas.shader.over")}</Label>
            </Shader>
          </Stage>
          <View class="flex-row flex-wrap items-center gap-2">
            <ToolButton
              testID="shader-pause"
              label={() => t(paused() ? "canvas.action.resume" : "canvas.action.pause")}
              onPress={() => paused.set(!paused())}
            />
            <SegmentedLabels
              testID="shader-pace"
              labels={PACES.map((pace) => t(pace.key))}
              selected={() => PACES.findIndex((pace) => pace.drift === drift())}
              onSelect={(at) => drift.set(PACES[at].drift)}
            />
          </View>
          <Caption testID="shader-note" text={() => t("canvas.shader.note")} />
        </>
      </If>
    </Demo>
  );
}
