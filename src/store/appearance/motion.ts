import * as config from "../config";
import { ANIMATIONS, oneOf, type AnimationStyle } from "./model";

const NATURAL: Readonly<Record<"fast" | "normal" | "slow", number>> = { fast: 150, normal: 250, slow: 400 };
const SNAPPY_SHARE = 0.6;

export function animationStyle(): AnimationStyle {
  return oneOf(ANIMATIONS, config.load().animationStyle, "natural");
}

export function setAnimationStyle(style: AnimationStyle): void {
  config.update((stored) => ({ ...stored, animationStyle: style }));
}

export function motionMs(kind: "fast" | "normal" | "slow"): number {
  const style = animationStyle();
  if (style === "off") return 0;
  return style === "snappy" ? Math.round(NATURAL[kind] * SNAPPY_SHARE) : NATURAL[kind];
}
