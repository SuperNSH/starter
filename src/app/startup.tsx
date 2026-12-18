import { effect } from "nsh";
import { logInfo } from "../services/logging";
import { restore as restoreAppearance } from "../store/appearance";
import * as config from "../store/config";
import * as storeTelemetry from "../store/telemetry";
import * as crash from "../store/crash";
import { subscribe, TOPIC_CONFIG_SAVED } from "../store/eventBus";
import { restore as restoreLocale } from "../store/locale";
import { watch as watchLifecycle } from "../store/lifecycle";
import { restoreLastRoute } from "../store/nav";
import { restore as restoreSession } from "../store/session";
import { checkAtLaunch } from "../store/update";
import { hasPendingLink, installShell, installTray, listenForLinks, openPendingLink } from "../shell/install";

export type Install = () => void | (() => void) | Promise<void | (() => void)>;

function logConfigSaved(): () => void {
  return subscribe(TOPIC_CONFIG_SAVED, (event) => {
    const name = config.peek().displayName;
    logInfo(`config saved (${event.payload}) for ${name || "(unnamed)"}`);
  });
}

export const STARTUP: readonly Install[] = [
  crash.install,
  config.loadConfig,
  storeTelemetry.restore,
  restoreLocale,
  installShell,
  watchLifecycle,
  openPendingLink,
  () => restoreLastRoute(hasPendingLink()),
  listenForLinks,
  logConfigSaved,
  restoreAppearance,
  restoreSession,
  installTray,
  checkAtLaunch,
  crash.uploadAtLaunch,
];

async function run(steps: readonly Install[], keep: (stop: () => void) => void): Promise<void> {
  for (const install of steps) {
    const stop = await install();
    if (typeof stop === "function") keep(stop);
  }
}

export function Startup(): undefined {
  effect(() => {
    const stops: Array<() => void> = [];
    let stopped = false;
    void run(STARTUP, (stop) => {
      if (stopped) stop();
      else stops.push(stop);
    }).catch((error: unknown) => console.error("startup stopped", error));
    return () => {
      stopped = true;
      for (const stop of stops.reverse()) stop();
    };
  });
  return undefined;
}
