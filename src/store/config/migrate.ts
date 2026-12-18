import { appError, type AppError } from "../../services/error";
import type { TelemetryMode } from "../../services/telemetry";
import { modes, paletteOf } from "../appearance/presets";

export const SCHEMA_VERSION = 2;

export interface AppConfig {
  readonly schemaVersion: number;
  readonly displayName: string;
  readonly theme: string;
  readonly palette: string;
  readonly rememberSession: boolean;
  readonly tutorialDismissed: boolean;
  readonly telemetryMode: TelemetryMode;
  readonly telemetryEndpoint: string;
  readonly crashReportEndpoint: string;
  readonly connectivityProbeUrl: string;
  readonly locale: string;
  readonly lastRoute: string;
  readonly sidebarCollapsed: boolean;
  readonly interfaceStyle: string;
  readonly colorScheme: string;
  readonly lightTheme: string;
  readonly darkTheme: string;
  readonly tintWithTheme: boolean;
  readonly paneStyle: string;
  readonly sidebarSide: string;
  readonly animationStyle: string;
}

export function newConfig(): AppConfig {
  return {
    schemaVersion: SCHEMA_VERSION,
    displayName: "",
    theme: "system",
    palette: "default",
    rememberSession: false,
    tutorialDismissed: false,
    telemetryMode: "off",
    telemetryEndpoint: "",
    crashReportEndpoint: "",
    connectivityProbeUrl: "",
    locale: "",
    lastRoute: "",
    sidebarCollapsed: false,
    interfaceStyle: "system",
    colorScheme: "auto",
    lightTheme: "default",
    darkTheme: "default",
    tintWithTheme: true,
    paneStyle: "comfortable",
    sidebarSide: "left",
    animationStyle: "natural",
  };
}

type Fields = Readonly<Record<string, unknown>>;

const MODES: readonly string[] = ["off", "local", "remote"];

export function storedVersion(raw: string): number | null {
  try {
    const value = JSON.parse(raw) as { schema_version?: unknown };
    return typeof value?.schema_version === "number" && Number.isInteger(value.schema_version) ? value.schema_version : null;
  } catch {
    return null;
  }
}

function text(fields: Fields, key: string, fallback: string): string {
  const value = fields[key];
  if (value === undefined) return fallback;
  if (typeof value !== "string") throw doesNotFit(`${key} is not a string`);
  return value;
}

function flag(fields: Fields, key: string): boolean {
  const value = fields[key];
  if (value === undefined) return false;
  if (typeof value !== "boolean") throw doesNotFit(`${key} is not a boolean`);
  return value;
}

function mode(fields: Fields, key: string): TelemetryMode {
  const value = fields[key];
  if (value === undefined) return "off";
  if (typeof value !== "string" || !MODES.includes(value)) throw doesNotFit(`${key} is not a telemetry mode`);
  return value as TelemetryMode;
}

const SCHEMES: readonly string[] = ["auto", "light", "dark"];
const PANES: readonly string[] = ["comfortable", "compact"];
const SIDES: readonly string[] = ["left", "right"];
const ANIMATIONS: readonly string[] = ["snappy", "natural", "off"];

function choice(fields: Fields, key: string, allowed: readonly string[], fallback: string): string {
  const value = fields[key];
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !allowed.includes(value)) throw doesNotFit(`${key} is not one of ${allowed.join(", ")}`);
  return value;
}

function flagOr(fields: Fields, key: string, fallback: boolean): boolean {
  return fields[key] === undefined ? fallback : flag(fields, key);
}

function fromLegacyPalette(key: string): { readonly light: string; readonly dark: string } {
  const palette = paletteOf(key);
  if (palette === null) return { light: "default", dark: "default" };
  const [light, dark] = modes(palette);
  return { light: light ? key : "default", dark: dark ? key : "default" };
}

function schemeFields(fields: Fields): Pick<AppConfig, "colorScheme" | "lightTheme" | "darkTheme" | "tintWithTheme" | "paneStyle" | "sidebarSide" | "animationStyle"> {
  const derived = fromLegacyPalette(text(fields, "palette", "default"));
  return {
    colorScheme: choice(fields, "color_scheme", SCHEMES, schemeFromTheme(text(fields, "theme", "system"))),
    lightTheme: text(fields, "light_theme", derived.light),
    darkTheme: text(fields, "dark_theme", derived.dark),
    tintWithTheme: flagOr(fields, "tint_with_theme", true),
    paneStyle: choice(fields, "pane_style", PANES, "comfortable"),
    sidebarSide: choice(fields, "sidebar_side", SIDES, "left"),
    animationStyle: choice(fields, "animation_style", ANIMATIONS, "natural"),
  };
}

function schemeFromTheme(theme: string): string {
  return theme === "light" || theme === "dark" ? theme : "auto";
}

export function doesNotFit(detail: string): AppError {
  return appError("invalid", "The config's fields do not fit").withDetail(detail);
}

export function fromFields(fields: Fields): AppConfig {
  return {
    schemaVersion: SCHEMA_VERSION,
    displayName: text(fields, "display_name", ""),
    theme: text(fields, "theme", "system"),
    palette: text(fields, "palette", "default"),
    rememberSession: flag(fields, "remember_session"),
    tutorialDismissed: flag(fields, "tutorial_dismissed"),
    telemetryMode: mode(fields, "telemetry_mode"),
    telemetryEndpoint: text(fields, "telemetry_endpoint", ""),
    crashReportEndpoint: text(fields, "crash_report_endpoint", ""),
    connectivityProbeUrl: text(fields, "connectivity_probe_url", ""),
    locale: text(fields, "locale", ""),
    lastRoute: text(fields, "last_route", ""),
    sidebarCollapsed: flag(fields, "sidebar_collapsed"),
    interfaceStyle: text(fields, "interface_style", "system"),
    ...schemeFields(fields),
  };
}

export function migrate(raw: string): AppConfig {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch (error) {
    throw appError("invalid", "The config is not JSON").withDetail(String(error));
  }
  const fields = (typeof value === "object" && value !== null ? value : {}) as Fields;
  const version = storedVersion(raw);
  if (version !== null && version > SCHEMA_VERSION) {
    throw appError("invalid", "The config is from a newer build").withDetail(`schema ${version} is newer than this build's ${SCHEMA_VERSION}`);
  }
  if (version === 2) return fromFields(fields);
  if (version === 1) {
    const config = fromFields(fields);
    return { ...config, telemetryMode: flag(fields, "telemetry_enabled") ? "local" : "off" };
  }
  return fromV0(fields);
}

function fromV0(fields: Fields): AppConfig {
  const name = fields.name;
  const dark = fields.dark;
  if (typeof name !== "string" || typeof dark !== "boolean") {
    throw appError("invalid", "The config has no known shape").withDetail("schema_version, name and dark are missing");
  }
  return { ...newConfig(), displayName: name, theme: dark ? "dark" : "system" };
}

export function toJson(config: AppConfig): string {
  return JSON.stringify({
    schema_version: SCHEMA_VERSION,
    display_name: config.displayName,
    theme: config.theme,
    palette: config.palette,
    remember_session: config.rememberSession,
    tutorial_dismissed: config.tutorialDismissed,
    telemetry_mode: config.telemetryMode,
    telemetry_endpoint: config.telemetryEndpoint,
    crash_report_endpoint: config.crashReportEndpoint,
    connectivity_probe_url: config.connectivityProbeUrl,
    locale: config.locale,
    last_route: config.lastRoute,
    sidebar_collapsed: config.sidebarCollapsed,
    interface_style: config.interfaceStyle,
    color_scheme: config.colorScheme,
    light_theme: config.lightTheme,
    dark_theme: config.darkTheme,
    tint_with_theme: config.tintWithTheme,
    pane_style: config.paneStyle,
    sidebar_side: config.sidebarSide,
    animation_style: config.animationStyle,
  });
}
