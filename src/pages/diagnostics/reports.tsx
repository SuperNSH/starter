import { platform } from "nsh";
import { t } from "nsh/i18n";
import { formatTime } from "../../services/time";
import * as config from "../../store/config";
import * as crash from "../../store/crash";
import * as telemetry from "../../store/telemetry";
import type { TelemetryMode } from "../../services/telemetry";
import { Card } from "../../ui/Layout";
import { Action, Actions, Row, Section } from "./parts";

function uploadText(upload: crash.Upload): string {
  let line = upload.inProgress
    ? t("diagnostics.crash.attempt", { n: String(upload.attempt) })
    : upload.uploaded > 0
      ? t("diagnostics.crash.uploaded", { n: String(upload.uploaded) })
      : t("diagnostics.crash.idle");
  if (upload.lastError !== null) line += `; ${upload.lastError}`;
  if (upload.nextRetryMs !== null) line += t("diagnostics.crash.retry_at", { time: formatTime(upload.nextRetryMs) });
  return line;
}

export function CrashCard() {
  void crash.refresh();
  const state = () => crash.crashes();
  const endpoint = () => config.peek().crashReportEndpoint;
  return (
    <Card>
      <Section title={t("diagnostics.crash.title")} />
      <Row
        label={t("diagnostics.crash.pending")}
        value={
          platform.os === "web"
            ? t("diagnostics.crash.not_on_web")
            : state().reports.length === 0
              ? t("diagnostics.none")
              : t("diagnostics.crash.waiting", { n: String(state().reports.length) })
        }
      />
      <Row label={t("diagnostics.crash.upload_to")} value={endpoint() === "" ? t("diagnostics.crash.no_endpoint") : endpoint()} />
      <Row label={t("diagnostics.crash.upload")} value={uploadText(state().upload)} />
      {state().reports.map((report) => (
        <Card>
          <Row label={report.message} value={`${report.timestamp} · ${report.location} · ${report.phase} · v${report.app_version}`} />
          <Actions>
            <Action name="Copy" label={t("diagnostics.crash.copy")} onPress={() => void crash.copy(report.id)} />
            <Action name="Delete" label={t("diagnostics.crash.delete")} onPress={() => void crash.remove(report.id)} />
          </Actions>
        </Card>
      ))}
      <Actions>
        <Action name="Upload reports" label={t("diagnostics.crash.upload_all")} onPress={() => crash.upload()} />
        <Action name="Refresh reports" label={t("diagnostics.crash.refresh")} onPress={() => void crash.refresh()} />
      </Actions>
    </Card>
  );
}

function modeText(mode: TelemetryMode): string {
  switch (mode) {
    case "off":
      return t("diagnostics.telemetry.off");
    case "local":
      return t("diagnostics.telemetry.local");
    case "remote":
      return t("diagnostics.telemetry.remote");
  }
}

export function TelemetryCard() {
  const status = () => telemetry.status();
  const queue = () => {
    const current = status();
    const line = t("diagnostics.telemetry.queued", { queued: String(current.queued), sent: String(current.sent) });
    return current.lastError === null ? line : `${line}; ${current.lastError}`;
  };
  const recent = () => {
    const names = telemetry.recent(5).map((event) => event.name);
    return names.length === 0 ? t("diagnostics.telemetry.nothing_kept") : names.join(", ");
  };
  return (
    <Card>
      <Section title={t("diagnostics.telemetry.title")} />
      <Row label={t("diagnostics.telemetry.mode")} value={modeText(status().mode)} />
      <Row label={t("diagnostics.telemetry.collector")} value={status().endpoint === "" ? t("diagnostics.telemetry.none_set") : status().endpoint} />
      <Row label={t("diagnostics.telemetry.queue")} value={queue()} />
      <Row label={t("diagnostics.telemetry.recent")} value={recent()} />
      <Actions>
        <Action name="Send test event" label={t("diagnostics.telemetry.send_test")} onPress={() => telemetry.sendTestEvent()} />
        <Action name="Flush telemetry" label={t("diagnostics.telemetry.flush")} onPress={() => telemetry.flush()} />
        <Action name="Refresh telemetry" label={t("diagnostics.telemetry.refresh")} onPress={() => telemetry.refresh()} />
      </Actions>
    </Card>
  );
}
