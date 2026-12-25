import { Clipboard, colorScheme, network, platform, setColorScheme, untracked } from "nsh";
import { Application, openPath } from "nsh/desktop";
import { t, type TranslationKey } from "nsh/i18n";
import { page as pageOf, sidebar } from "../app/pages";
import { parse, type Route } from "../app/routes";
import { appError } from "../services/error";
import { sleep } from "../services/time";
import * as logging from "../services/logging";
import * as manifest from "../services/manifest";
import * as appearance from "../store/appearance";
import * as errors from "../store/errors";
import * as eventBus from "../store/eventBus";
import * as hotkey from "../store/hotkey";
import * as inbox from "../store/inbox";
import { appLocale } from "../store/locale";
import * as nav from "../store/nav";
import * as session from "../store/session";
import { spawnTask, tasks } from "../store/tasks";
import * as undo from "../store/undo";
import { STYLE_KEY, THEME_KEY } from "./host";

const TOUR_KEY = "tutorial";
const THEME_PREFIX = "theme:";
const STYLE_PREFIX = "style:";
const STYLE_NAMES = {
  glass: "settings_appearance.style_glass",
  classic: "settings_appearance.style_classic",
  transparent: "settings_appearance.style_transparent",
  solid: "settings_appearance.style_solid",
} as const;
const TICKS = 5;
const TICK_MS = 1000;
const LOG_LINES = 20;

export interface Command {
  id: string;
  title: string;
  subtitle: string | null;
  group: string;
  symbol: string;
  shortcut: string | null;
  reason: string | null;
  checked: boolean;
}

export function enabled(command: Command): boolean {
  return command.reason === null;
}

function command(id: string, title: TranslationKey, group: TranslationKey, symbol: string): Command {
  return { id, title: t(title), subtitle: null, group: t(group), symbol, shortcut: null, reason: null, checked: false };
}

function shortcut(c: Command, keys: string): Command {
  return { ...c, shortcut: keys };
}

function subtitle(c: Command, key: TranslationKey): Command {
  return { ...c, subtitle: t(key) };
}

function unless(c: Command, off: boolean, key: TranslationKey): Command {
  return off ? { ...c, reason: t(key) } : c;
}

function checked(c: Command, on: boolean): Command {
  return { ...c, checked: on };
}

function desktopOs(): boolean {
  return platform.os === "macos" || platform.os === "windows" || platform.os === "linux";
}

function logsDir(): string | null {
  return logging.logsDir();
}

function tour(): Route | null {
  return sidebar().find((route) => pageOf(route).key === TOUR_KEY) ?? null;
}

function openRoute(segments: string[]): void {
  const route = parse(segments);
  if (route !== null) nav.open(route);
}

export function actions(): Command[] {
  appLocale();
  const signedIn = session.user() !== null;
  const desktop = desktopOs();
  const dark = colorScheme() === "dark";
  return [
    shortcut(command("action:undo", "shell.command.undo", "shell.palette.actions", "arrow.uturn.backward"), "mod+z"),
    shortcut(command("action:redo", "shell.command.redo", "shell.palette.actions", "arrow.uturn.forward"), "mod+shift+z"),
    subtitle(command("action:sample_task", "shell.command.sample_task", "shell.palette.actions", "play"), "shell.command.sample_task_sub"),
    subtitle(
      command("action:copy_diagnostics", "shell.command.copy_diagnostics", "shell.palette.actions", "doc.on.clipboard"),
      "shell.command.copy_diagnostics_sub",
    ),
    unless(
      unless(command("action:open_logs", "shell.command.open_logs", "shell.palette.actions", "folder"), !desktop, "shell.reason.desktop_only"),
      desktop && logsDir() === null,
      "shell.reason.no_logs",
    ),
    unless(
      unless(
        command("action:open_config", "shell.command.open_config", "shell.palette.actions", "folder.badge.gearshape"),
        !desktop,
        "shell.reason.desktop_only",
      ),
      desktop && logging.dataDir() === null,
      "shell.reason.no_files",
    ),
    unless(command("action:restart", "shell.command.restart", "shell.palette.actions", "arrow.clockwise"), !desktop, "shell.reason.desktop_only"),
    unless(
      subtitle(command("action:tour", "shell.command.tour", "shell.palette.actions", "sparkles"), "shell.command.tour_sub"),
      tour() === null,
      "shell.reason.no_tour",
    ),
    unless(command("action:sign_in", "shell.command.sign_in", "shell.palette.actions", "person.crop.circle"), signedIn, "shell.reason.signed_in"),
    unless(
      command("action:sign_out", "shell.command.sign_out", "shell.palette.actions", "rectangle.portrait.and.arrow.right"),
      !signedIn,
      "shell.reason.signed_out",
    ),
    checked(scheme(command("action:light", "shell.command.light", "shell.palette.appearance", "sun.max"), dark), !dark),
    checked(scheme(command("action:dark", "shell.command.dark", "shell.palette.appearance", "moon"), !dark), dark),
    unless(
      shortcut(command("action:next_style", "shell.command.next_style", "shell.palette.styles", "square.stack"), STYLE_KEY),
      !appearance.offersMaterials(),
      "settings_appearance.contrast_note",
    ),
    ...styles(),
    ...themes(),
  ];
}

function scheme(c: Command, switchesTo: boolean): Command {
  return switchesTo ? shortcut(c, THEME_KEY) : c;
}

export function styles(): Command[] {
  const current = appearance.material();
  return appearance.INTERFACE_STYLES.map((style) => ({
    id: `${STYLE_PREFIX}${style}`,
    title: t("shell.command.style", { name: t(STYLE_NAMES[style]) }),
    subtitle: null,
    group: t("shell.palette.styles"),
    symbol: "square.on.square",
    shortcut: null,
    reason: style === "solid" || appearance.offersMaterials() ? null : t("settings_appearance.contrast_note"),
    checked: style === current,
  }));
}

export function themes(): Command[] {
  const current = appearance.palette();
  return appearance.PALETTES.map((palette) => ({
    id: `${THEME_PREFIX}${palette.key}`,
    title: palette.name,
    subtitle: t("shell.command.theme_sub"),
    group: t("shell.palette.themes"),
    symbol: "paintpalette",
    shortcut: null,
    reason: null,
    checked: palette.key === current,
  }));
}

function startSampleTask(): void {
  spawnTask("sample", async () => {
    for (let tick = 0; tick < TICKS; tick++) {
      await sleep(TICK_MS);
      eventBus.publish(eventBus.TOPIC_TASK, "sample tick");
    }
  });
}

function openFolder(dir: string | null): void {
  if (dir === null) return;
  openPath(dir).catch((detail: unknown) => {
    errors.reportError(appError("unavailable", t("shell.error.open_folder")).withDetail(String(detail)));
  });
}

export function diagnosticsText(): string {
  return untracked(() => {
    const info = manifest.info();
    const running = tasks().filter((task) => task.state === "running").length;
    const current = hotkey.status();
    const lines = [
      `app: ${info.name} ${info.version} (${info.id})`,
      `os: ${platform.name} ${platform.version}`,
      `route: ${nav.current()}`,
      `network: ${network().kind}`,
      `session: ${session.user() === null ? "signed out" : "signed in"}`,
      `tasks running: ${running}`,
      `unread: ${inbox.unread()}`,
      `errors queued: ${errors.errors().length}`,
      `global shortcut: ${current.keystroke} ${hotkey.statusText(current.status)}`,
      "log:",
      ...logging.logTail(LOG_LINES).map((line) => `  ${line.level} ${line.message}`),
    ];
    return lines.join("\n");
  });
}

export function run(id: string): void {
  if (id.startsWith(THEME_PREFIX)) {
    appearance.setPalette(id.slice(THEME_PREFIX.length));
    return;
  }
  if (id.startsWith(STYLE_PREFIX)) {
    const style = appearance.INTERFACE_STYLES.find((s) => s === id.slice(STYLE_PREFIX.length));
    if (style !== undefined) appearance.setInterfaceStyle(style);
    return;
  }
  if (!actions().some((c) => c.id === id && enabled(c))) return;
  switch (id) {
    case "action:next_style":
      return appearance.cycleInterfaceStyle();
    case "action:undo":
      return undo.undo();
    case "action:redo":
      return undo.redo();
    case "action:sample_task":
      return startSampleTask();
    case "action:copy_diagnostics":
      return void Clipboard.writeText(diagnosticsText());
    case "action:open_logs":
      return openFolder(logsDir());
    case "action:open_config":
      return openFolder(logging.dataDir());
    case "action:restart":
      return Application.restart();
    case "action:tour": {
      const route = tour();
      if (route !== null) nav.open(route);
      return;
    }
    case "action:sign_in":
      return openRoute(["sign_in"]);
    case "action:sign_out":
      return session.signOut();
    case "action:light":
      return setColorScheme("light");
    case "action:dark":
      return setColorScheme("dark");
  }
}
