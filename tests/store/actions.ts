import { Storage } from "nsh";
import { type CrashReport, Crash } from "starter-native";
import * as appearance from "../../src/store/appearance";
import { GHOSTTY, NO_BACKGROUND } from "../fixtures/themes/ghostty";
import { setImport } from "./appearanceRows";
import * as config from "../../src/store/config";
import * as connectivity from "../../src/store/connectivity";
import * as crash from "../../src/store/crash";
import * as errors from "../../src/store/errors";
import * as eventBus from "../../src/store/eventBus";
import * as hotkey from "../../src/store/hotkey";
import * as inbox from "../../src/store/inbox";
import * as locale from "../../src/store/locale";
import * as nav from "../../src/store/nav";
import * as session from "../../src/store/session";
import * as shell from "../../src/store/shell";
import * as storeTelemetry from "../../src/store/telemetry";
import * as tasks from "../../src/store/tasks";
import * as undo from "../../src/store/undo";
import * as update from "../../src/store/update";
import { appError } from "../../src/services/error";
import * as logging from "../../src/services/logging";
import * as secrets from "../../src/services/secrets";
import { useForProcess, type FakeUpdater } from "../../src/services/updater";
import * as probes from "./probes";

export type Run = () => void | Promise<void>;

let heard: string[] = [];

export interface Tools {
  readonly fake: FakeUpdater;
  readonly logFileTail: { set(text: string): void };
  say(text: string): void;
  startSample(): void;
  cancelLatest(): void;
}

function report(message: string): CrashReport {
  return Crash.report(message, "src/a.rs:1:1", "", "main", "1.0");
}

async function seededSecrets(): Promise<string> {
  const entries = await secrets.readAll();
  return JSON.stringify(Object.fromEntries(entries.map((entry) => [entry.key, entry.value])));
}

export function actions(tools: Tools): Record<string, Run> {
  const write = (message: string) => async () => {
    const dir = crash.dataDir();
    if (dir === null) return;
    await Crash.write(await report(message), dir);
    await crash.refresh();
  };
  return {
    "open-items": () => nav.open("items"),
    "open-settings": () => nav.open("settings"),
    "open-home": () => nav.open(""),
    "push-diagnostics": () => nav.push("diagnostics"),
    pop: () => nav.pop(),
    truncate: () => nav.truncate(1),
    undo: () => undo.undo(),
    redo: () => undo.redo(),
    "toggle-theme": () => appearance.toggle(),
    "palette-gruvbox": () => appearance.setPalette("gruvbox"),
    "palette-default": () => appearance.applyKey("default"),
    glass: () => appearance.setInterfaceStyle("glass"),
    classic: () => appearance.setInterfaceStyle("classic"),
    "locale-zh": () => locale.setAppLocale("zh-CN"),
    "locale-en": () => locale.setAppLocale("en"),
    "sign-in": async () => {
      const user = await session.signIn("ada@example.com", "hunter22");
      tools.say(`signed in ${user.displayName}`);
    },
    "sign-in-wrong": async () => {
      await session.signIn("ada@example.com", "nope").then(() => tools.say("signed in?!"), (error: { code?: string }) => tools.say(`refused ${error.code}`));
    },
    "sign-up": async () => {
      const user = await session.signUp("bo@example.com", "longenough");
      tools.say(`signed up ${user.displayName}`);
    },
    "sign-up-short": async () => {
      await session.signUp("bo@example.com", "short").then(() => tools.say("signed up?!"), (error: { code?: string; message?: string }) => tools.say(`refused ${error.code}: ${error.message}`));
    },
    "sign-out": () => session.signOut(),
    "memory-secrets": () => secrets.useMemoryForProcess(),
    "dump-secrets": async () => tools.say(await seededSecrets()),
    sample: () => tools.startSample(),
    cancel: () => tools.cancelLatest(),
    "cancel-all": () => {
      tasks.cancelAll();
    },
    publish: () => {
      for (const word of ["first", "second", "third"]) eventBus.publish("diagnostic.batch", word);
    },
    "test-error": () => errors.reportError(appError("diagnostic", "Test error from Diagnostics. Dismiss it when read.").withDetail("raised to verify the central surface")),
    dismiss: () => {
      const queued = errors.errors();
      const last = queued[queued.length - 1];
      if (last) errors.dismissError(last.id);
    },
    "reset-first-run": async () => {
      await Storage.setItem(config.FIRST_RUN_KEY, "done");
      config.resetFirstRun();
      tools.say("The welcome shows at the next launch");
    },
    "telemetry-local": () => storeTelemetry.setMode("local"),
    "telemetry-test": () => storeTelemetry.sendTestEvent(),
    "telemetry-flush": () => storeTelemetry.flush(),
    "telemetry-refresh": () => storeTelemetry.refresh(),
    connectivity: () => connectivity.check(),
    "crash-earlier": write("Earlier crash"),
    "crash-later": write("Later crash"),
    "crash-panic": () => crash.triggerTestPanic(),
    "crash-refresh": () => crash.refresh(),
    "crash-upload": () => crash.upload(),
    "crash-delete-first": async () => {
      const first = crash.crashes().reports[0];
      if (first) await crash.remove(first.id);
    },
    "crash-delete-bad": () => crash.remove("../x"),
    inbox: () => {
      inbox.record(`n${inbox.entries().length}`, "", true);
    },
    "inbox-read": () => inbox.markAllRead(),
    "inbox-clear": () => inbox.clear(),
    log: () => {
      logging.logInfo("info line");
      logging.logWarn("warn line");
      logging.logError("error line");
      tools.say("");
    },
    "log-clear": () => {
      logging.clearLog();
      tools.say("");
    },
    hotkey: () => hotkey.setStatus("mod+shift+k", "registered"),
    "fake-updater": () => useForProcess(tools.fake),
    "fake-release": () =>
      tools.fake.edit((script) => {
        script.check = { ok: true, release: { version: "1.1.0", notes: "notes", size: 300 } };
        script.chunks = [100, 200];
      }),
    "fake-fail-check": () =>
      tools.fake.edit((script) => {
        script.check = { ok: false, detail: "refused by the test" };
      }),
    "fake-fail-download": () =>
      tools.fake.edit((script) => {
        script.downloadError = "refused by the test";
      }),
    "update-check": () => update.check(),
    "update-download": () => update.download(),
    "update-install": () => update.install(),
    "update-retry": () => update.retry(),
    rail: () => shell.toggleRail(),
    "rail-restore": () => shell.restoreRail(),
    "palette-open": () => shell.openPalette(),
    "command-bar": () => shell.requestCommandBar(),
    "crash-dir": () => tools.say(crash.dir() ?? "none"),
    "scheme-auto": () => appearance.setSchemeChoice("auto"),
    "scheme-light": () => appearance.setSchemeChoice("light"),
    "scheme-dark": () => appearance.setSchemeChoice("dark"),
    "theme-light-gruvbox": () => appearance.setThemeFor("light", "gruvbox"),
    "theme-dark-harness": () => {
      const theme = appearance.customThemes().find((entry) => entry.name === "Harness dark");
      if (theme) appearance.setThemeFor("dark", theme.id);
    },
    "preview-nex": () => appearance.previewTheme("nex"),
    "preview-clear": () => appearance.previewTheme(null),
    "tint-off": () => appearance.setTintWithTheme(false),
    "pane-compact": () => appearance.setPaneStyle("compact"),
    "side-right": () => appearance.setSidebarSide("right"),
    "anim-off": () => appearance.setAnimationStyle("off"),
    "custom-new-dark": () => {
      appearance.saveCustomTheme({ ...appearance.draftTheme("dark", "default"), name: "Harness dark" });
    },
    "custom-delete-harness": () => {
      for (const theme of appearance.customThemes()) {
        if (theme.name.startsWith("Harness dark")) appearance.deleteCustomTheme(theme.id);
      }
    },
    "import-ghostty": () => {
      const outcome = appearance.importTheme("harness-ghostty.conf", GHOSTTY);
      setImport(outcome.ok ? "ok" : `error:${outcome.error.code}`);
    },
    "import-bad": () => {
      const outcome = appearance.importTheme("harness-bad.conf", NO_BACKGROUND);
      setImport(outcome.ok ? "ok" : `error:${outcome.error.code}`);
    },
    subscribe: () => {
      heard = [];
      eventBus.subscribe("diagnostic.batch", (event) => {
        heard.push(event.payload);
        tools.say(`heard ${heard.join(",")}`);
      });
    },
    "publish-many": () => {
      for (let i = 0; i < 120; i += 1) eventBus.publish("diagnostic.batch", `e${i}`);
    },
    "read-logfile": async () => {
      logging.logInfo("file line");
      const lines = await logging.logFileTail(20);
      tools.logFileTail.set(lines.map((line) => `[${line.level}] ${line.message}`).join(" / ") || "empty");
      tools.say("");
    },
    "updater-support": () => tools.say(probes.updateProbe()),
  };
}
