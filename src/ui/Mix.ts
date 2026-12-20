import { platform } from "nsh";

export type MixControl = "switch" | "checkbox" | "segmented" | "select" | "slider" | "stepper" | "date";

const NATIVE_ON: Record<MixControl, readonly string[]> = {
  switch: ["ios"],
  checkbox: ["ios", "macos"],
  segmented: ["ios"],
  select: ["ios", "macos"],
  slider: ["ios", "macos"],
  stepper: ["ios"],
  date: ["ios"],
};

export function nativeFor(control: MixControl): boolean {
  return NATIVE_ON[control].includes(platform.os);
}
