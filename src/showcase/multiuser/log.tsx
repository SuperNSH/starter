import { computed, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { stampLabel } from "./model";
import type { Multiuser } from "./state";
import { outcomeLabel, peerTint } from "./labels";
import { EmptyState } from "../../ui/States";
import { Body, Caption } from "../../ui/Text";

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
      <View class="size-3 rounded-full" style={{ backgroundColor: peerTint(props.row().tint) }} />
      <Body class="flex-1 truncate">{props.row().text}</Body>
      <View class="w-16 items-end">
        <Caption>{props.row().stamp}</Caption>
      </View>
      <Caption class="w-16" style={props.row().applied ? {} : { color: token("foreground") }}>{props.row().outcome}</Caption>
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
      {rows().length === 0 ? <EmptyState title={t("multiuser.log.empty")} /> : null}
      <Each of={rows()} key={(item) => (item as Row).seq}>
        {(row) => <LogRow row={row as () => Row} />}
      </Each>
    </View>
  );
}
