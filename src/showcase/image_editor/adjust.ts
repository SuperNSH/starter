import { t } from "nsh/i18n";

export interface AdjustSpec {
  brightness: number;
  contrast: number;
  saturation: number;
  blur: number;
  grayscale: boolean;
  sepia: boolean;
  invert: boolean;
}

export const IDENTITY: AdjustSpec = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  blur: 0,
  grayscale: false,
  sepia: false,
  invert: false,
};

export function isIdentity(a: AdjustSpec): boolean {
  return (
    a.brightness === 0 &&
    a.contrast === 0 &&
    a.saturation === 0 &&
    a.blur === 0 &&
    !a.grayscale &&
    !a.sepia &&
    !a.invert
  );
}

function signed(v: number): string {
  return `${v > 0 ? "+" : ""}${v}`;
}

export function summary(a: AdjustSpec): string {
  const on: string[] = [];
  if (a.brightness !== 0) on.push(`${t("image_editor.adjust.brightness")} ${signed(a.brightness)}`);
  if (a.contrast !== 0) on.push(`${t("image_editor.adjust.contrast")} ${signed(a.contrast)}`);
  if (a.saturation !== 0) on.push(`${t("image_editor.adjust.saturation")} ${signed(a.saturation)}`);
  if (a.blur !== 0) on.push(`${t("image_editor.adjust.blur")} ${a.blur}`);
  if (a.grayscale) on.push(t("image_editor.adjust.grayscale"));
  if (a.sepia) on.push(t("image_editor.adjust.sepia"));
  if (a.invert) on.push(t("image_editor.adjust.invert"));
  return on.length === 0 ? t("image_editor.adjust.none") : on.join(t("image_editor.adjust.separator"));
}
