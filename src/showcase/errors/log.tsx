import { View, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { formatTime } from "../../services/time";
import { Button } from "../../ui/Button";
import { Badge } from "../../ui/Layout";
import { Code, Muted, Body } from "../../ui/Text";
import type { Entry, Log } from "./record";

const SURFACE_KEYS: Record<string, Parameters<typeof t>[0]> = {
  Banner: "errors.surface.banner",
  Toast: "errors.surface.toast",
  Inline: "errors.surface.inline",
  Boundary: "errors.surface.boundary",
  "Render error page": "errors.surface.render",
  "Offline banner": "errors.surface.offline",
  "Crash report": "errors.surface.crash",
};

function surfaceLabel(surface: string): string {
  const key = SURFACE_KEYS[surface];
  return key === undefined ? surface : t(key);
}

export function LogView(props: { log: Log }): JSX.Element {
  const entries = () => props.log.entries();
  return (
    <View class="gap-3">
      <View class="flex-row items-center justify-between">
        <Muted>{`${entries().length} ${t(entries().length === 1 ? "errors.log.entry" : "errors.log.entries")}`}</Muted>
        <Button variant="outline" size="small" disabled={entries().length === 0} onPress={() => props.log.clear()}>
          {t("errors.log.clear")}
        </Button>
      </View>
      {entries().length === 0 ? (
        <Muted>{t("errors.log.empty")}</Muted>
      ) : (
        <View testID="errors-log" class="rounded-lg border" style={{ borderColor: token("border") }}>
          {entries().map((entry, index) => (
            <LogRow entry={entry} last={index === entries().length - 1} />
          ))}
        </View>
      )}
    </View>
  );
}

function LogRow(props: { entry: Entry; last: boolean }): JSX.Element {
  return (
    <View class={props.last ? "flex-row flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2" : "flex-row flex-wrap items-center gap-x-3 gap-y-1 border-b px-3 py-2"} style={{ borderColor: token("border") }}>
      <Muted class="text-xs tabular-nums">{formatTime(props.entry.atMs)}</Muted>
      <Code>{props.entry.code}</Code>
      <Body class="min-w-[160px] flex-1 text-sm">{props.entry.message}</Body>
      <Badge tone="neutral">{surfaceLabel(props.entry.surface)}</Badge>
    </View>
  );
}
