import { Shader, Text, shadersAvailable, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { withAlpha } from "../../ui/Tokens";
import { Caption, Demo, ToolButton } from "./parts";
import * as design from "../../ui/Design";

export const AURORA = "struct Uniforms {\n    tint: vec3f,\n    drift: f32,\n}\n\nfn band(uv: vec2f, phase: f32, drift: f32) -> f32 {\n    let w = uv.x * 2.4 + nsh.time * drift + phase;\n    let crest = sin(w) * 0.5 + 0.5;\n    return 1.0 - smoothstep(0.1, 0.85, uv.y - crest * 0.45);\n}\n\nfn shade(uv: vec2f) -> vec4f {\n    let a = band(uv, 0.0, uniforms.drift) * 0.7;\n    let b = band(uv, 1.7, uniforms.drift * 1.4) * 0.5;\n    let glow = clamp(a + b, 0.0, 1.0);\n    return vec4f(uniforms.tint * (0.55 + 0.45 * glow), glow * 0.9);\n}";

export function ShaderDemo(): JSX.Element {
  const paused = signal(false);
  const drift = signal(0.7);
  return (
    <Demo title={t("canvas.shader.title")} subtitle={t("canvas.shader.subtitle")}>
      {shadersAvailable() ? (
        <Shader
          testID="shader-view"
          accessibilityLabel="Aurora shader"
          source={AURORA}
          paused={paused()}
          uniforms={{ tint: token("chart-3"), drift: drift() }}
          class="overflow-hidden rounded-lg border border-border bg-muted"
          style={{ height: design.demo.stage.shader }}
        >
          <Text class="p-3 text-xs" style={{ color: withAlpha(token("foreground"), 0.7) }}>
            {t("canvas.shader.over")}
          </Text>
        </Shader>
      ) : (
        <View class="items-center justify-center rounded-lg bg-muted" style={{ height: design.demo.stage.shader }}>
          <Text class="text-xs text-muted-foreground">{t("canvas.shader.unavailable")}</Text>
        </View>
      )}
      <View class="flex-row gap-2">
        <ToolButton
          testID="shader-pause"
          label={() => t(paused() ? "canvas.action.resume" : "canvas.action.pause")}
          onPress={() => paused.set(!paused())}
        />
        <ToolButton label={() => t("canvas.shader.calm")} onPress={() => drift.set(0.2)} />
        <ToolButton label={() => t("canvas.shader.swift")} onPress={() => drift.set(1.6)} />
      </View>
      <Caption testID="shader-note" text={() => t("canvas.shader.note")} />
    </Demo>
  );
}
