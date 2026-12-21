import { platform } from "nsh";
import type { EnvValue, ViewStyle } from "nsh";

export function classes(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(" ");
}

export function hugOnDesktop(): string | undefined {
  return platform.desktop ? "self-start" : undefined;
}

export const SAFE_AREA_CLASS = "pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)] pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]";

export function safeAreaPlus(px: number): ViewStyle {
  const edge = (side: "top" | "right" | "bottom" | "left"): EnvValue =>
    `calc(env(safe-area-inset-${side}) + ${px}px)` as EnvValue;
  return { paddingTop: edge("top"), paddingRight: edge("right"), paddingBottom: edge("bottom"), paddingLeft: edge("left") };
}
