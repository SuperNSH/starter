import { token } from "nsh";
import type { ViewStyle } from "nsh";
import { withAlpha } from "./Tokens";
import * as design from "./Design";

export function focusRing(offset: number = design.focus.offset): ViewStyle {
  return { outlineWidth: design.focus.width, outlineOffset: offset, outlineColor: token("ring") };
}

function wash(alpha: number): ViewStyle {
  return { backgroundColor: withAlpha(token("foreground"), alpha) };
}

export function hoverWash(): ViewStyle {
  return wash(design.alpha.hover);
}

export function pressWash(): ViewStyle {
  return wash(design.alpha.soft);
}

export function rowSelectedWash(): ViewStyle {
  return wash(design.alpha.light);
}

export function hoverDim(): ViewStyle {
  return { opacity: design.opacity.hover };
}

export function pressDim(): ViewStyle {
  return { opacity: design.opacity.press };
}

export function disabledDim(): ViewStyle {
  return { opacity: design.opacity.disabled };
}
