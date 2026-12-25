import { platform, View } from "nsh";
import { t } from "nsh/i18n";
import { formatTime } from "../../services/time";
import * as config from "../../store/config";
import * as crash from "../../store/crash";
import * as telemetry from "../../store/telemetry";
import type { TelemetryMode } from "../../services/telemetry";
import { notify } from "../../ui/Toast";
import { Fact, Facts } from "../../ui/Columns";
import { Action, Actions, Block, Group } from "./parts";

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
    <Group title={t("diagnostics.crash.title")}>
      <Block first>
        <Facts>
          <Fact
            label={t("diagnostics.crash.pending")}
            value={
              platform.os === "web"
                ? t("diagnostics.crash.not_on_web")
                : state().reports.length === 0
                  ? t("diagnostics.none")
                  : t("diagnostics.crash.waiting", { n: String(state().reports.length) })
            }
          />
          <Fact label={t("diagnostics.crash.upload_to")} value={endpoint() === "" ? t("diagnostics.crash.no_endpoint") : endpoint()} />
          <Fact label={t("diagnostics.crash.upload")} value={uploadText(state().upload)} />
        </Facts>
      </Block>
      {state().reports.map((report) => (
        <Block>
          <Fact label={report.message} value={`${report.timestamp} · ${report.location} · ${report.phase} · v${report.app_version}`} />
          <View class="flex-row flex-wrap gap-2">
            <Action label={t("diagnostics.crash.copy")} onPress={() => void crash.copy(report.id).then(() => notify(t("diagnostics.actions.copied")))} />
            <Action label={t("diagnostics.crash.delete")} onPress={() => void crash.remove(report.id)} />
          </View>
        </Block>
      ))}
      <Actions>
        <Action label={t("diagnostics.crash.upload_all")} disabled={state().reports.length === 0} onPress={() => crash.upload()} />
        <Action label={t("diagnostics.crash.refresh")} onPress={() => void crash.refresh()} />
      </Actions>
    </Group>
  );
}

function modeText(mode: TelemetryMode): string {
  switch (mode) {
    case "off":
      return t("settings.telemetry.off");
    case "local":
      return t("settings.telemetry.local");
    case "remote":
      return t("settings.telemetry.remote");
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
    <Group title={t("diagnostics.telemetry.title")}>
      <Block first>
        <Facts>
          <Fact label={t("diagnostics.telemetry.mode")} value={modeText(status().mode)} />
          <Fact label={t("diagnostics.telemetry.collector")} value={status().endpoint === "" ? t("diagnostics.telemetry.none_set") : status().endpoint} />
          <Fact label={t("diagnostics.telemetry.queue")} value={queue()} />
          <Fact label={t("diagnostics.telemetry.recent")} value={recent()} />
        </Facts>
      </Block>
      <Actions>
        <Action label={t("diagnostics.telemetry.send_test")} disabled={status().mode === "off"} onPress={() => telemetry.sendTestEvent()} />
        <Action label={t("diagnostics.telemetry.flush")} disabled={status().mode !== "remote"} onPress={() => telemetry.flush()} />
        <Action label={t("diagnostics.telemetry.refresh")} onPress={() => telemetry.refresh()} />
      </Actions>
    </Group>
  );
}
