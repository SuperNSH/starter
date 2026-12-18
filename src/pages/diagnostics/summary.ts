import { platform } from "nsh";
import { dataDir, logTail } from "../../services/logging";
import { info } from "../../services/manifest";
import * as config from "../../store/config";
import { validate } from "../../store/config/validation";
import * as connectivity from "../../store/connectivity";
import * as crash from "../../store/crash";
import * as errors from "../../store/errors";
import * as telemetry from "../../store/telemetry";
import * as undo from "../../store/undo";
import { probeText } from "./health";

export function summary(): string {
  const manifest = info();
  const current = config.peek();
  const status = telemetry.status();
  const net = connectivity.status();
  const [back, forward] = undo.depth();
  const crashes = crash.crashes();
  const lines = [
    `${manifest.name} ${manifest.version} (${manifest.id})`,
    `os: ${platform.os}`,
    `data: ${dataDir() ?? "None on this platform"}`,
    `config: v${current.schemaVersion} theme=${current.theme} palette=${current.palette}`,
    ...validate(current).map((lint) => `lint ${lint.severity}: ${lint.message}`),
    ...(config.quarantined() === null ? [] : [`config quarantined: ${config.quarantined()}`]),
    `crash reports: ${crashes.reports.length}`,
    `telemetry: ${status.mode} queued=${status.queued} sent=${status.sent}`,
    `network: ${net.network} online=${net.online} probe=${probeText(net.probe)}`,
    `undo: ${back}/${forward}`,
    `errors queued: ${errors.errors().length}`,
    ...logTail(20).map((line) => `[${line.level}] ${line.message}`),
  ];
  return lines.join("\n") + "\n";
}
