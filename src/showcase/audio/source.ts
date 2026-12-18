import { Clip, Synth } from "starter-media";
import type { PickedFile } from "nsh";
import { t } from "nsh/i18n";
import { appLocale } from "../../store/locale";

export const RATE = 8000;
export const SECONDS = 6;
export const MAX_FILE = 64 * 1024 * 1024;
const MAX_MINUTES = 10;

export type About =
  | { kind: "bundled" }
  | { kind: "opened"; name: string; rate: number; channels: number }
  | { kind: "tooLarge"; name: string }
  | { kind: "failed"; name: string; why: string };

export type Opened = { kind: "ok"; clip: Clip; about: About } | { kind: "failed"; about: About };

export function bundledClip(): Clip {
  return Synth.voice(RATE, SECONDS);
}

export function decodeText(error: unknown): string {
  const info = (error ?? {}) as { code?: string; message?: string };
  const message = info.message ?? "";
  switch (info.code) {
    case "NO_TRACK":
      return t("audio.decode.no_track");
    case "CODEC":
      return t("audio.decode.codec", { error: message });
    case "STOPPED":
      return t("audio.decode.stopped", { error: message });
    case "TOO_LONG":
      return t("audio.decode.too_long", { minutes: MAX_MINUTES });
    case "EMPTY":
      return t("audio.decode.empty");
    default:
      return t("audio.decode.not_audio");
  }
}

export function aboutText(about: About): string {
  appLocale();
  switch (about.kind) {
    case "bundled":
      return t("audio.clip.bundled", { rate: RATE });
    case "opened": {
      const channels = about.channels === 1 ? t("audio.clip.mono") : t("audio.clip.mixed", { n: about.channels });
      return about.name + " · " + about.rate + " Hz · " + channels;
    }
    case "tooLarge":
      return t("audio.clip.too_large", { name: about.name, mb: MAX_FILE / 1024 / 1024 });
    case "failed":
      return t("audio.clip.failed", { name: about.name, why: about.why });
  }
}

export async function openPicked(picked: PickedFile): Promise<Opened> {
  if (picked.status === "tooLarge" || picked.file === null) {
    return { kind: "failed", about: { kind: "tooLarge", name: picked.name } };
  }
  try {
    const bytes = new Uint8Array(await picked.file.arrayBuffer());
    const clip = Clip.decode(picked.name, bytes);
    const about: About = { kind: "opened", name: picked.name, rate: clip.rate, channels: clip.channels };
    return { kind: "ok", clip, about };
  } catch (error) {
    return { kind: "failed", about: { kind: "failed", name: picked.name, why: decodeText(error) } };
  }
}
