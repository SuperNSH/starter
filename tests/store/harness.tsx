import { Scroll, effect, mount, signal, Storage, Text, View, type JSX } from "nsh";
import { Window } from "nsh/desktop";
import { t } from "nsh/i18n";
import { Crash } from "starter-native";
import * as appearance from "../../src/store/appearance";
import * as appearanceRows from "./appearanceRows";
import * as config from "../../src/store/config";
import { validate } from "../../src/store/config/validation";
import * as connectivity from "../../src/store/connectivity";
import * as crash from "../../src/store/crash";
import * as errors from "../../src/store/errors";
import * as eventBus from "../../src/store/eventBus";
import * as hotkey from "../../src/store/hotkey";
import * as inbox from "../../src/store/inbox";
import * as lifecycle from "../../src/store/lifecycle";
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
import * as monitoring from "../../src/services/monitoring";
import * as secrets from "../../src/services/secrets";
import { formatTime, sleep } from "../../src/services/time";
import { FakeUpdater, useForProcess } from "../../src/services/updater";
import { actions } from "./actions";
import * as probes from "./probes";

const ready = signal(false);
export const bump = signal(0);
export const note = signal("");
export const secretsJson = signal("");
export const fake = new FakeUpdater();
export const fakeApiResult = signal("pending");
export const emailResult = signal("pending");
export const busResult = signal("pending");
export const ringsResult = signal("pending");
export const logFileTail = signal("");

export function say(text: string): void {
  note.set(text);
  bump.update((count) => count + 1);
}

async function startup(): Promise<void> {
  const [dir, seed] = await Promise.all([Storage.getItem("test.dataDir"), Storage.getItem("test.secrets")]);
  crash.useDataDirForProcess(dir);
  crash.install();
  eventBus.subscribe(eventBus.TOPIC_CONFIG_SAVED, (event) => {
    const name = config.peek().displayName;
    logging.logInfo(`config saved (${event.payload}) for ${name === "" ? "(unnamed)" : name}`);
  });
  await config.loadConfig();
  storeTelemetry.restore();
  if (seed !== null) {
    secrets.useMemoryForProcess();
    for (const [key, value] of Object.entries(JSON.parse(seed) as Record<string, string>)) await secrets.write(key, value);
  }
  locale.restore();
  lifecycle.watch();
  nav.restoreLastRoute(false);
  appearance.restore();
  session.restore();
  await update.checkAtLaunch();
  await crash.uploadAtLaunch();
  ready.set(true);
  busResult.set(probes.busProbe());
  ringsResult.set(probes.ringsProbe());
  fakeApiResult.set(await probes.fakeApiProbe());
  emailResult.set(await probes.emailProbe());
  bump.update((count) => count + 1);
}

function button(id: string, run: () => void | Promise<void>): JSX.Element {
  return (
    <View testID={`b-${id}`} role="button" onPress={() => void run()}>
      <Text>{id}</Text>
    </View>
  );
}

function Harness(): JSX.Element {
  effect(() => {
    void startup();
  });
  const queued = errors.errors;
  const rows: readonly (readonly [string, () => string])[] = [
    ["ready", () => (ready() ? "ready" : "loading")],
    ["config", () => {
      const c = config.load();
      return `v${c.schemaVersion}|${c.displayName}|${c.theme}|${c.palette}|${c.interfaceStyle}|${c.telemetryMode}|${c.lastRoute}|${c.rememberSession}|${c.locale}|${c.sidebarCollapsed}|${c.crashReportEndpoint}|${c.telemetryEndpoint}|${c.connectivityProbeUrl}`;
    }],
    ["flags", () => {
      const c = config.load();
      return `unreadable=${config.unreadable()} quarantined=${config.quarantined() ?? "-"} lints=${validate(c).map((lint) => `${lint.severity}: ${lint.message} (${lint.field})`).join("; ")}`;
    }],
    ["errors", () => queued().map((error) => `${error.id}:${error.code}:${error.message}${error.detail ? ` (${error.detail})` : ""}`).join("|")],
    ["monitoring", () => monitoring.sink().errors().map((recorded) => recorded.error.code).join(",")],
    ["tasks", () => tasks.tasks().map((task) => `#${task.id} ${task.name} ${task.state}`).join("|")],
    ["events", () => eventBus.events().map((event) => event.payload).join("|")],
    ["undo", () => {
      const [back, forward] = undo.depth();
      return `${back} to undo, ${forward} to redo: ${undo.labels().join(", ")}`;
    }],
    ["nav", () => nav.pushed().join(",")],
    ["modes", () => appearanceRows.modesRow()],
    ["themes", () => appearanceRows.themesRow()],
    ["custom", () => appearanceRows.customRow()],
    ["importer", () => appearanceRows.importRow()],
    ["session", () => {
      const state = session.sessionState();
      const account = session.account();
      return `${state.kind}|${session.user()?.email ?? ""}|${account?.provider ?? ""}|${account?.expiresAt ?? ""}`;
    }],
    ["token-end", () => {
      const account = session.account();
      return account?.expiresAt === undefined || account?.expiresAt === null ? "none" : `Access token ends: ${formatTime(account.expiresAt * 1000)} UTC`;
    }],
    ["secrets", () => secretsJson()],
    ["telemetry", () => {
      const tel = storeTelemetry.status();
      return `${tel.mode}|${tel.endpoint}|${tel.queued} queued, ${tel.sent} sent|${tel.lastError ?? ""}`;
    }],
    ["recent", () => storeTelemetry.recent(5).map((event) => event.name).join(",")],
    ["net", () => {
      const net = connectivity.status();
      return `${net.online ? "Online" : "Offline"}|${net.network}|${JSON.stringify(net.probe)}`;
    }],
    ["crash", () => {
      const crashes = crash.crashes();
      return `${crashes.reports.length} waiting|${crashes.upload.inProgress ? "uploading" : "idle"}|attempt ${crashes.upload.attempt}|${crashes.upload.uploaded} uploaded|${crashes.upload.lastError ?? ""}`;
    }],
    ["crash-ids", () => crash.crashes().reports.map((report) => `${report.id}@${report.message}@${report.thread}@${report.app_version}`).join("|")],
    ["inbox", () => `${inbox.entries().length} entries, ${inbox.unread()} unread: ${inbox.entries().map((entry) => `${entry.title}${entry.read ? " (read)" : ""}`).join(",")}`],
    ["log", () => {
      bump();
      return logging.logTail(6).map((line) => `[${line.level}] ${line.message}`).join(" / ");
    }],
    ["logfile", () => logging.logFile() ?? "no log file"],
    ["log-count", () => {
      bump();
      const all = logging.logTail(1000);
      return `${all.length}|${all[0]?.message ?? ""}`;
    }],
    ["note", () => note()],
    ["phase", () => lifecycle.currentPhase()],
    ["look", () => `${appearance.palette()}|${appearance.interfaceStyle()}|${appearance.material()}|${appearance.offersMaterials()}`],
    ["locale", () => `${locale.appLocale()}|${t("diagnostics.probe.off")}|${locale.pageTitle("diagnostics.page_title", "fallback")}`],
    ["hotkey", () => {
      const current = hotkey.status();
      return `${current.keystroke} ${current.status}`;
    }],
    ["update", () => {
      const phase = update.phase();
      return `${phase.kind}|${phase.kind === "downloading" ? `${phase.received}/${phase.total}` : ""}|${phase.kind === "failed" ? phase.message : ""}|${fake.now().checks} checks, ${fake.now().installs} installs`;
    }],
    ["shell", () => `${shell.sidebarOpen()}|${shell.sidebarRail()}|${shell.paletteOpen()}|${shell.exitPromptOpen()}|${shell.exitArmed()}|${shell.commandBarRequests()}`],
    ["pkce", () => probes.pkceProbe()],
    ["wire", () => probes.wireProbe()],
    ["token", () => probes.tokenProbe()],
    ["otlp", () => probes.otlpProbe()],
    ["validation", () => probes.validationProbe()],
    ["time-id", () => probes.timeIdProbe()],
    ["capabilities", () => probes.capabilitiesProbe()],
    ["log-parse", () => probes.logProbe()],
    ["inbox-probe", () => probes.inboxProbe()],
    ["undo-probe", () => probes.undoProbe()],
    ["crash-probe", () => probes.crashProbe()],
    ["update-probe", () => probes.updateProbe()],
    ["error-probe", () => probes.errorProbe()],
    ["auth-config", () => probes.authConfigProbe()],
    ["microphone", () => probes.microphoneProbe()],
    ["palettes", () => probes.palettesProbe()],
    ["migrate", () => probes.migrateProbe()],
    ["validate", () => probes.validateProbe()],
    ["fake-api", () => fakeApiResult()],
    ["bus", () => busResult()],
    ["rings", () => ringsResult()],
    ["email", () => emailResult()],
    ["logfile-tail", () => {
      bump();
      return logFileTail();
    }],
  ];
  const runs = actions({ fake, say, startSample, cancelLatest, logFileTail });
  return (
    <Window id="main">
      <Scroll style={{ flex: 1 }}>
        {rows.map(([id, text]) => (
          <Text testID={`t-${id}`}>{text()}</Text>
        ))}
        {Object.entries(runs).map(([id, run]) => button(id, run))}
      </Scroll>
    </Window>
  );
}

function startSample(): void {
  tasks.spawnTask("sample", async (signal) => {
    for (let i = 0; i < 5; i += 1) {
      await sleep(1000, signal);
      eventBus.publish(eventBus.TOPIC_TASK, "sample tick");
    }
  });
}

function cancelLatest(): void {
  const running = tasks.tasks().filter((task) => task.state === "running");
  const last = running[running.length - 1];
  if (last) tasks.cancel(last.id);
}

mount(Harness);
