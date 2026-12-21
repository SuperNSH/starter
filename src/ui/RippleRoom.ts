import { platform } from "nsh";
import type { ViewStyle } from "nsh";

const ROOM = 8;
// why: Android draws the checkbox and radio glyphs 6dp inside their 32dp drawable.
const GLYPH_INSET = 6;

export type RippleControl = "switch" | "checkbox" | "radio";

export function rippleRoom(control: RippleControl): ViewStyle {
  if (platform.os !== "android") return {};
  return { margin: -ROOM, marginLeft: control === "switch" ? -ROOM : -(ROOM + GLYPH_INSET) };
}
