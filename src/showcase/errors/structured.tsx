import { View, signal, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { AppError, appError } from "../../services/error";
import { formatTime, nowMs } from "../../services/time";
import * as errors from "../../store/errors";
import { Button } from "../../ui/Button";
import { MessageBanner } from "../../ui/Form";
import { SwitchRow } from "../../ui/Controls";
import { Body, Caption, Code } from "../../ui/Text";
import * as design from "../../ui/Design";
import type { Log } from "./record";
import { chainOf } from "./fs";

export function exportFailure(): AppError {
  return new AppError(
    "report.export",
    "Could not export the November report",
    "while writing report-2026-11.csv",
    new AppError(
      "storage",
      "The app's storage is full",
      "needed 2.4 MB, 0.3 MB free",
      new AppError("io", "No space left on device", "os error 28"),
    ),
  );
}

export function causeLine(chain: AppError[]): string {
  return chain
    .slice(1)
    .map((error) => `${error.code}: ${error.message}`)
    .join(" ← ");
}

export function Structured(props: { log: Log }): JSX.Element {
  const head = exportFailure();
  const chain = chainOf(head);
  const causes = causeLine(chain);
  return (
    <View class="gap-3">
      <View testID="errors-chain" class="gap-2">
        {chain.map((error, depth) => (
          <Link depth={depth} error={error} />
        ))}
      </View>
      <View class="flex-row">
        <Button
          variant="outline"
          name={t("errors.structured.raise_export")}
          onPress={() => {
            errors.reportError(appError(head.code, head.message).withDetail(causes));
            props.log.record(head.code, head.message, "Banner");
          }}
        >
          {t("errors.structured.raise")}
        </Button>
      </View>
    </View>
  );
}

export function Link(props: { depth: number; error: AppError }): JSX.Element {
  return (
    <View class="gap-1" style={{ paddingLeft: props.depth * design.space.lg }}>
      <View class="flex-row flex-wrap items-center gap-2">
        <Caption>{t(props.depth === 0 ? "errors.chain.error" : "errors.chain.caused_by")}</Caption>
        <Code>{props.error.code}</Code>
      </View>
      <Body>{props.error.message}</Body>
      <If when={props.error.detail !== undefined}>
        {() => <Caption>{t("errors.chain.context", { detail: props.error.detail ?? "" })}</Caption>}
      </If>
    </View>
  );
}

type Sync = { kind: "ready" } | { kind: "held" } | { kind: "synced"; at: string };

export function Offline(props: { offline: () => boolean; setOffline: (next: boolean) => void; log: Log }): JSX.Element {
  const status = signal<Sync>({ kind: "ready" });
  const sync = () => {
    if (props.offline()) {
      status.set({ kind: "held" });
      props.log.record("network.offline", "Sync attempted while offline", "Offline banner");
    } else {
      status.set({ kind: "synced", at: formatTime(nowMs()) });
    }
  };
  return (
    <View class="gap-3">
      <SwitchRow label={t("errors.offline.simulate")} checked={props.offline} onChange={props.setOffline} />
      <View class="flex-row flex-wrap items-center gap-3">
        <Button variant="outline" onPress={sync}>
          {t("errors.offline.sync")}
        </Button>
        <Body>{syncText(status())}</Body>
      </View>
    </View>
  );
}

function syncText(status: Sync): string {
  switch (status.kind) {
    case "ready":
      return t("errors.offline.ready");
    case "held":
      return t("errors.offline.held");
    case "synced":
      return t("errors.offline.synced", { at: status.at });
  }
}

export function OfflineBanner(props: { offline: () => boolean }): JSX.Element {
  return (
    <If when={props.offline()}>
      {() => <MessageBanner testID="errors-offline-banner" role="alert" message={t("errors.offline.banner")} tone={token("warning")} />}
    </If>
  );
}
