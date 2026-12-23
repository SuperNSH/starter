import { platform, token, View } from "nsh";
import type { JSX } from "nsh";
import { blursInApp, major } from "./Glass";
import { withAlpha } from "./Tokens";

export type ScrollEdgeSide = "top" | "bottom";

export const FULL_SHARE = 0.25;
const EASE_STOPS = 12;

export const BLUR_STEPS = [0.75, 1.5, 3, 6, 10, 16] as const;
const STRONGEST = BLUR_STEPS[BLUR_STEPS.length - 1];

export function edgeStrength(at: number, full = FULL_SHARE): number {
  if (at <= full) return 1;
  const t = Math.min(1, (at - full) / (1 - full));
  const eased = t * t * (3 - 2 * t);
  return 1 - (t + eased) / 2;
}

function placeOf(strength: number, full: number): number {
  let near = full;
  let far = 1;
  for (let round = 0; round < 24; round++) {
    const middle = (near + far) / 2;
    if (edgeStrength(middle, full) > strength) near = middle;
    else far = middle;
  }
  return (near + far) / 2;
}

function seenStrength(radius: number): number {
  return Math.sqrt(radius / STRONGEST);
}

export interface BlurBand {
  radius: number;
  whole: number;
  end: number;
}

export function blurBands(full = FULL_SHARE): BlurBand[] {
  return BLUR_STEPS.map((radius, step) => ({
    radius,
    whole: placeOf(seenStrength(radius), full),
    end: step === 0 ? 1 : placeOf(seenStrength(BLUR_STEPS[step - 1]), full),
  }));
}

function away(side: ScrollEdgeSide): string {
  return side === "top" ? "to bottom" : "to top";
}

function bandMask(side: ScrollEdgeSide, band: BlurBand): string {
  const ink = token("foreground");
  return `linear-gradient(${away(side)}, ${withAlpha(ink, 1)} 0%, ${withAlpha(ink, 1)} ${(band.whole / band.end) * 100}%, ${withAlpha(ink, 0)} 100%)`;
}

function fade(side: ScrollEdgeSide, color: string, alpha: number, full: number): string {
  const stops = Array.from({ length: EASE_STOPS + 1 }, (_, step) => {
    const at = full + ((1 - full) * step) / EASE_STOPS;
    return `${withAlpha(color, alpha * edgeStrength(at, full))} ${at * 100}%`;
  });
  return `linear-gradient(${away(side)}, ${withAlpha(color, alpha)} 0%, ${stops.join(", ")})`;
}

const MASK_DEPTH = 0.9;

function maskDepth(): number {
  return platform.os === "windows" ? 1 : MASK_DEPTH;
}

function blursOnMaterial(): boolean {
  // why: Windows paints a backdropFilter over the pixels it copied, so stacked ones turn a see-through ground black.
  return platform.os !== "windows";
}

export function edgeMask(side: ScrollEdgeSide, height: number, amount: number, full = FULL_SHARE): string {
  const stops = Array.from({ length: EASE_STOPS + 1 }, (_, step) => {
    const at = step / EASE_STOPS;
    return `${withAlpha(token("foreground"), 1 - edgeStrength(at, full) * maskDepth() * amount)} ${at * height}px`;
  });
  return `linear-gradient(${away(side)}, ${stops.join(", ")})`;
}

const BEYOND_BAR = 1.65;

export function edgeHeight(bar: number): number {
  return Math.round(bar * BEYOND_BAR);
}

export interface ScrollEdgeProps {
  side: ScrollEdgeSide;
  height: number;
  shade?: number;
  full?: number;
  surface?: string | null;
  shown?: boolean;
  testID?: string;
}

export function ScrollEdge(props: ScrollEdgeProps): JSX.Element {
  const shade = () => (blursInApp(platform.os, major(platform.version)) ? (props.shade ?? 0.35) : 1);
  return (
    <View
      testID={props.testID}
      class="transition-opacity duration-200"
      style={{
        opacity: (props.shown ?? true) ? 1 : 0,
        position: "absolute",
        left: 0,
        right: 0,
        top: props.side === "top" ? 0 : undefined,
        bottom: props.side === "bottom" ? 0 : undefined,
        height: props.height,
        pointerEvents: "none",
      }}
    >
      <If when={props.surface !== null || blursOnMaterial()}>
        {() =>
          blurBands(props.full).map((band) => (
            <View
              style={{
                position: "absolute",
                top: props.side === "top" ? 0 : undefined,
                bottom: props.side === "bottom" ? 0 : undefined,
                right: 0,
                left: 0,
                height: props.height * band.end,
                pointerEvents: "none",
                backdropFilter: `blur(${band.radius}px)`,
                maskImage: bandMask(props.side, band),
              }}
            />
          ))
        }
      </If>
      <If when={props.surface !== null}>
        {() => (
          <View
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              left: 0,
              pointerEvents: "none",
              backgroundImage: fade(props.side, props.surface ?? token("background"), shade(), props.full ?? FULL_SHARE),
            }}
          />
        )}
      </If>
    </View>
  );
}
