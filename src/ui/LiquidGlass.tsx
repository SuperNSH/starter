import { colorScheme, nativeComponent, platform, Shader, token, View } from "nsh";
import type { BoxShadowLayer, JSX, ViewStyle } from "nsh";
import { blursInApp, drawnGlass, listGround, major, panelVeil, useGlass, webGlass } from "./Glass";
import type { Surface } from "./Glass";
import { withAlpha } from "./Tokens";
import * as design from "./Design";

const COMMON = `
struct Uniforms {
    radii: vec4f,
    tint: vec4f,
    veil: vec4f,
    spread: f32,
    clarity: f32,
    unseen: f32,
}

const TAPS = 48;
const GOLDEN_ANGLE = 2.39996323;
const EDGE = 12.0;
const BEND = 6.0;
const GATHER = 0.15;
const FLAT = 22.0;
const FROST = vec3f(0.977);
const FROST_SHARE = 0.525;
const FROST_SATURATION = 2.2;
const CLEAR_GAIN = 1.3;
const CLEAR_LIFT = 0.103;
const HIGHLIGHT = 0.02;
const LUMA = vec3f(0.2126, 0.7152, 0.0722);

fn outline(pt: vec2f) -> f32 {
    let extent = nsh.size * 0.5;
    let p = pt - extent;
    let top = select(uniforms.radii.x, uniforms.radii.y, p.x > 0.0);
    let foot = select(uniforms.radii.w, uniforms.radii.z, p.x > 0.0);
    let r = min(select(top, foot, p.y > 0.0), min(extent.x, extent.y));
    let q = abs(p) - extent + vec2f(r);
    return length(max(q, vec2f(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

fn facing(pt: vec2f) -> vec2f {
    let e = 0.5;
    let n = vec2f(
        outline(pt + vec2f(e, 0.0)) - outline(pt - vec2f(e, 0.0)),
        outline(pt + vec2f(0.0, e)) - outline(pt - vec2f(0.0, e)),
    );
    let l = length(n);
    return select(n / max(l, 1e-4), vec2f(0.0), l < 1e-4);
}

fn body(seen: vec3f) -> vec3f {
    let frosted = mix(seen, FROST, FROST_SHARE);
    let level = dot(frosted, LUMA);
    let regular = clamp(vec3f(level) + (frosted - vec3f(level)) * FROST_SATURATION, vec3f(0.0), vec3f(1.0));
    let clear = clamp(seen * CLEAR_GAIN + CLEAR_LIFT, vec3f(0.0), vec3f(1.0));
    let col = mix(regular, clear, uniforms.clarity);
    let tinted = mix(col, uniforms.tint.rgb * (0.4 + 0.6 * dot(col, LUMA)), uniforms.tint.a);
    return mix(tinted, uniforms.veil.rgb, uniforms.veil.a);
}
`;

const READS_BEHIND = `${COMMON}
fn behind(pt: vec2f) -> vec4f {
    var sum = vec4f(0.0);
    for (var i = 0; i < TAPS; i = i + 1) {
        let share = (f32(i) + 0.5) / f32(TAPS) * 0.97;
        let reach = uniforms.spread * sqrt(-2.0 * log(1.0 - share));
        let turn = f32(i) * GOLDEN_ANGLE;
        let at = clamp(pt + reach * vec2f(cos(turn), sin(turn)), vec2f(0.5), nsh.size - vec2f(0.5));
        let c = sample_backdrop(at / nsh.size);
        sum += vec4f(c.rgb * c.a, c.a);
    }
    let seen = sum.a / f32(TAPS);
    return vec4f(mix(uniforms.veil.rgb, sum.rgb / max(sum.a, 1e-4), min(seen * 4.0, 1.0)), seen);
}

fn cover(seen: f32) -> f32 {
    return mix(uniforms.unseen, 1.0, seen);
}

fn shade(uv: vec2f) -> vec4f {
    let pt = uv * nsh.size;
    let d = outline(pt);
    let px = 1.0 / nsh.scale;
    if (d > px) {
        return vec4f(0.0);
    }
    let depth = max(-d, 0.0);
    if (depth >= FLAT) {
        let seen = behind(pt);
        return vec4f(body(seen.rgb), cover(seen.a));
    }
    let n = facing(pt);
    let center = nsh.size * 0.5;
    let band = 1.0 - clamp(depth / EDGE, 0.0, 1.0);
    let bent = center + (pt - center) * (1.0 - GATHER * band * band * band) - n * band * band * BEND;
    let seen = behind(bent);
    var col = body(seen.rgb);
    let dip = smoothstep(2.0, 4.0, depth) * (1.0 - smoothstep(5.0, FLAT, depth)) * max(max(-n.y, 0.0), 0.5 * abs(n.x));
    col = col * (1.0 - 0.025 * dip);
    let side = pow(abs(n.x), 3.0);
    let line = max(0.35 + 0.35 * side, px * 0.5);
    if (depth > line + px * 2.4) {
        return vec4f(clamp(col, vec3f(0.0), vec3f(1.0)), cover(seen.a));
    }
    let raw = behind(pt).rgb;
    let raw_level = dot(raw, LUMA);
    let rim = 1.0 - smoothstep(line - px * 0.5, line + px * 0.5, depth);
    let rim_col = max(mix(vec3f(raw_level), raw, 0.8) * mix(0.9, 0.7, side) - vec3f(mix(0.03, 0.075, side)), vec3f(0.0));
    col = mix(col, rim_col, rim);
    let glint = smoothstep(line, line + px * 0.75, depth) * (1.0 - smoothstep(line + px, line + px * 2.4, depth));
    let hue = clamp(raw / max(raw_level, 0.02), vec3f(0.0), vec3f(2.0));
    col += glint * pow(abs(n.y), 3.0) * HIGHLIGHT * (vec3f(1.0) + 12.0 * (vec3f(1.0) - col)) * mix(vec3f(1.0), hue, 0.5);
    return vec4f(clamp(col, vec3f(0.0), vec3f(1.0)), cover(seen.a));
}
`;

const LAID_OVER = `${COMMON}
fn shade(uv: vec2f) -> vec4f {
    let pt = uv * nsh.size;
    let d = outline(pt);
    let px = 1.0 / nsh.scale;
    if (d > px) {
        return vec4f(0.0);
    }
    let depth = max(-d, 0.0);
    let n = facing(pt);
    let side = pow(abs(n.x), 3.0);
    let base = body(vec3f(0.0));
    let through = clamp(dot(body(vec3f(1.0)) - base, LUMA), 0.0, 1.0);
    let line = max(0.35 + 0.35 * side, px * 0.5);
    let rim = 1.0 - smoothstep(line - px * 0.5, line + px * 0.5, depth);
    var col = mix(vec4f(base, 1.0 - through), vec4f(0.0, 0.0, 0.0, 0.5 + 0.2 * side), rim);
    let glint = smoothstep(line, line + px * 0.75, depth) * (1.0 - smoothstep(line + px, line + px * 2.4, depth));
    col += vec4f(glint * pow(abs(n.y), 3.0) * HIGHLIGHT * (vec3f(1.0) + 12.0 * (vec3f(1.0) - base)), 0.0);
    return vec4f(clamp(col.rgb / max(col.a, 1e-4), vec3f(0.0), vec3f(1.0)), col.a);
}
`;

export type Corners = readonly [topLeft: number, topRight: number, bottomRight: number, bottomLeft: number];

export interface LiquidGlassProps {
  radius: number | Corners;
  clear?: boolean;
  tint?: string | null;
  veil?: string | null;
  blurredBehind?: boolean;
  opaque?: boolean;
  inPage?: boolean;
  inBar?: boolean;
  always?: boolean;
  panel?: boolean;
}

function readsBehind(props: LiquidGlassProps): boolean {
  // why: nsh copies the pixels behind each sample_backdrop shader through the CPU on every frame, and nsh-platform-linux shows no loaded image until a frame is on time.
  return !props.inPage && !(props.inBar && !blursInApp(platform.os, major(platform.version)));
}

function cornersOf(radius: number | Corners): Corners {
  return typeof radius === "number" ? [radius, radius, radius, radius] : radius;
}

interface LensProps {
  radii: Corners;
  blur: number;
  bend: number;
  edge: number;
  saturate: number;
}

const Lens = nativeComponent<LensProps>("starter.lens", { props: ["radii", "blur", "bend", "edge", "saturate"] });

const COVER: ViewStyle = { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, pointerEvents: "none" };

function rounded(corners: Corners): ViewStyle {
  return {
    borderTopLeftRadius: corners[0],
    borderTopRightRadius: corners[1],
    borderBottomRightRadius: corners[2],
    borderBottomLeftRadius: corners[3],
  };
}

function lit(alpha: number): string {
  return withAlpha(token(colorScheme() === "dark" ? "foreground" : "background"), alpha);
}

function controlRim(): ViewStyle {
  const { near, far, hairline } = design.lens[colorScheme()];
  return {
    boxShadow: [
      { x: 0, y: 0, blur: 0, spread: 1, inset: true, color: withAlpha(token("foreground"), hairline) },
      { x: 1, y: 1, blur: 0, spread: 0, inset: true, color: lit(near) },
      { x: -1, y: -1, blur: 0, spread: 0, inset: true, color: lit(far) },
    ],
  };
}

function panelRim(): { boxShadow: BoxShadowLayer[] } {
  const { top, foot, ring, glow } = design.lens[colorScheme()];
  return {
    boxShadow: [
      { x: 0, y: 0, blur: 0, spread: 1, inset: true, color: withAlpha(token("foreground"), ring) },
      { x: 0, y: 1, blur: 0, spread: colorScheme() === "dark" ? 0 : 1, inset: true, color: lit(top) },
      { x: 0, y: -1, blur: 0, spread: colorScheme() === "dark" ? 0 : 1, inset: true, color: lit(foot) },
      { x: 0, y: 8, blur: 10, spread: -7, inset: true, color: lit(glow) },
    ],
  };
}

export function listSurface(): ViewStyle {
  const glass = useGlass();
  if (!webGlass() || !glass()) return listGround();
  const { blur, saturate } = design.lens.panel;
  const lift = { ...design.shadow.lightBar, color: withAlpha(token("backdrop"), design.alpha.third) };
  return {
    backgroundColor: panelVeil("menu"),
    borderWidth: 0,
    backdropFilter: design.blurFilter({ radius: blur, saturate }),
    boxShadow: [...panelRim().boxShadow, lift],
  };
}

function lensFill(props: LiquidGlassProps): string {
  if (props.veil) return props.veil;
  const look = design.lens[colorScheme()];
  if (props.inPage) return withAlpha(token("foreground"), look.inPage);
  if (colorScheme() === "dark") return withAlpha(token("muted-foreground"), props.clear ? look.clear : look.regular);
  return withAlpha(token("background"), props.clear ? look.clear : look.regular);
}

function WebGlass(props: LiquidGlassProps): JSX.Element {
  const corners = () => cornersOf(props.radius);
  const kind = () => (props.clear ? "clear" : "regular");
  const optics = () => design.lens[props.panel ? "panel" : kind()];
  return (
    <View testID="web-glass" style={{ ...COVER, zIndex: -1 }}>
      <If when={readsBehind(props) && !props.opaque}>
        {() => <Lens testID="web-lens" radii={corners()} blur={optics().blur} bend={optics().bend} edge={optics().edge} saturate={optics().saturate} style={COVER} />}
      </If>
      <View testID="web-glass-face" style={[COVER, rounded(corners()), props.panel ? panelRim() : controlRim(), { backgroundColor: lensFill(props) }]} />
    </View>
  );
}

function ShaderGlass(props: LiquidGlassProps): JSX.Element {
  const corners = () => cornersOf(props.radius);
  return (
    <Shader
      testID="liquid-glass"
      source={readsBehind(props) ? READS_BEHIND : LAID_OVER}
      uniforms={{
        radii: [...corners()],
        tint: props.tint ?? withAlpha(token("background"), design.material.glassScrim),
        veil: props.veil ?? "transparent",
        spread: props.clear ? design.liquid.clearSpread : design.liquid.regularSpread,
        clarity: props.clear ? 1 : 0,
        unseen: props.blurredBehind ? design.liquid.overBlur : design.liquid.overNothing,
      }}
      style={{
        ...COVER,
        ...rounded(corners()),
        zIndex: -1,
        backgroundColor: props.blurredBehind ? "transparent" : props.veil ?? "transparent",
      }}
    />
  );
}

export function LiquidGlass(props: LiquidGlassProps): JSX.Element {
  const glass = useGlass();
  return (
    <If when={(props.always || glass()) && drawnGlass()}>
      {() => (webGlass() ? <WebGlass {...props} /> : <ShaderGlass {...props} />)}
    </If>
  );
}

export interface GlassPanelProps {
  surface: Surface;
  radius?: number | Corners;
  blurredBehind?: boolean;
}

export function GlassPanel(props: GlassPanelProps): JSX.Element {
  return <LiquidGlass panel radius={props.radius ?? design.radius.overlay} veil={panelVeil(props.surface)} blurredBehind={props.blurredBehind} />;
}

export function PopupGlass(props: { surface?: Surface; radius?: number }): JSX.Element {
  return <GlassPanel surface={props.surface ?? "popover"} radius={props.radius} blurredBehind={platform.os === "windows"} />;
}

export function MenuGlass(props: { children?: JSX.Element }): JSX.Element {
  const glass = useGlass();
  return (
    <If when={glass() && drawnGlass()} else={<>{props.children}</>}>
      {() => (
        <View style={{ padding: design.space.xs }}>
          <PopupGlass surface="menu" />
          {props.children}
        </View>
      )}
    </If>
  );
}
