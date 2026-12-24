import { platform } from "nsh";
import type { OS } from "nsh";

export type MixControl =
  | "switch"
  | "checkbox"
  | "radio"
  | "segmented"
  | "select"
  | "slider"
  | "stepper"
  | "date"
  | "time"
  | "color"
  | "alert"
  | "actionSheet";

const NATIVE_ON: Record<MixControl, readonly OS[]> = {
  switch: ["ios", "macos"],
  checkbox: [],
  radio: ["android"],
  segmented: ["ios"],
  select: ["ios", "macos"],
  slider: ["ios", "macos"],
  stepper: ["ios"],
  date: ["ios"],
  time: ["ios"],
  color: ["ios", "macos"],
  alert: ["ios", "macos"],
  actionSheet: ["ios"],
};

export function nativeOn(control: MixControl, os: OS): boolean {
  return NATIVE_ON[control].includes(os);
}

export function nativeFor(control: MixControl): boolean {
  return nativeOn(control, platform.os);
}
