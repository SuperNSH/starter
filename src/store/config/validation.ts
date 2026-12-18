import { paletteOf } from "../appearance";
import type { AppConfig } from "./migrate";

export const NAME_MAX = 64;

export type Severity = "info" | "warning" | "error";

export interface Lint {
  readonly field: string;
  readonly severity: Severity;
  readonly message: string;
}

function lint(field: string, severity: Severity, message: string): Lint {
  return { field, severity, message };
}

const THEMES: readonly string[] = ["system", "light", "dark"];

export function validate(config: AppConfig): Lint[] {
  const out: Lint[] = [];
  const name = config.displayName.trim();
  if (name === "") {
    out.push(lint("display_name", "info", "No display name is set"));
  } else if ([...name].length > NAME_MAX) {
    out.push(lint("display_name", "warning", `The display name is longer than ${NAME_MAX} characters`));
  }
  if ([...name].some((ch) => /[\p{Cc}]/u.test(ch))) {
    out.push(lint("display_name", "warning", "The display name holds control characters"));
  }
  if (!THEMES.includes(config.theme)) {
    out.push(lint("theme", "warning", `Unknown theme "${config.theme}"; following the system`));
  }
  if (config.palette !== "" && paletteOf(config.palette) === null) {
    out.push(lint("palette", "warning", `Unknown palette "${config.palette}"; drawing with Default`));
  }
  const urls: readonly (readonly [string, string])[] = [
    ["telemetry_endpoint", config.telemetryEndpoint],
    ["crash_report_endpoint", config.crashReportEndpoint],
    ["connectivity_probe_url", config.connectivityProbeUrl],
  ];
  for (const [field, url] of urls) {
    if (url !== "" && !(url.startsWith("http://") || url.startsWith("https://"))) {
      out.push(lint(field, "error", `"${url}" is not an http(s) URL`));
    }
  }
  if (config.telemetryMode === "remote" && config.telemetryEndpoint === "") {
    out.push(lint("telemetry_endpoint", "warning", "Remote telemetry has no collector endpoint; events stay queued"));
  }
  return out;
}
