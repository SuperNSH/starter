import jetbrainsMono from "../../assets/fonts/JetBrainsMono.ttf";
import onest from "../../assets/fonts/Onest.ttf";

export const FONTS = { sans: onest, mono: jetbrainsMono } as const;

export function canvasFont(size: number, weight = 400): string {
  return `${weight} ${size.toFixed(1)}px Onest, sans-serif`;
}
