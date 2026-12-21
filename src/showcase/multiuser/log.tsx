import { computed, Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { stampLabel } from "./model";
import type { Multiuser } from "./state";
import { outcomeLabel, peerTint } from "./labels";
import { Muted } from "../../ui/Text";

interface Row {
  seq: number;
  tint: number;
  text: string;
  stamp: string;
  outcome: string;
  applied: boolean;
}

function LogRow(props: { row: () => Row }): JSX.Element {
  return (
    <View class="flex-row items-center gap-3 py-2">
      <View class="size-2.5 rounded-full" style={{ backgroundColor: peerTint(props.row().tint) }} />
      <Text class="text-sm flex-1 truncate">{props.row().text}</Text>
      <View class="w-14 items-end">
        <Muted>{props.row().stamp}</Muted>
      </View>
      <Text class="text-xs w-16" style={{ opacity: props.row().applied ? 0.7 : 1 }}>{props.row().outcome}</Text>
    </View>
  );
}

export function OpLog(props: { state: Multiuser }): JSX.Element {
  const { session, rev } = props.state;
  const rows = computed((): Row[] => {
    rev();
    return session.log
      .slice()
      .reverse()
      .map((e) => ({
        seq: e.seq,
        tint: e.tint,
        text: `${e.who} ${e.what}`,
        stamp: stampLabel(e.stamp),
        outcome: outcomeLabel(e.outcome),
        applied: e.outcome.tag === "applied",
      }));
  });
  return (
    <View testID="mu-log" class="flex-col">
      {rows().length === 0 ? <Muted>{t("multiuser.log.empty")}</Muted> : null}
      <Each of={rows()} key={(item) => (item as Row).seq}>
        {(row) => <LogRow row={row as () => Row} />}
      </Each>
    </View>
  );
}
