import { Button } from "../../ui/Button";
import { Card, Section } from "../../ui/Layout";
import { Muted } from "../../ui/Text";
import { computed, Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { stampLabel } from "./model";
import { NAMES, winnerOf } from "./session";
import type { Conflict } from "./session";
import type { Multiuser } from "./state";

function story(conflict: Conflict, settled: boolean): [string, string] {
  const [a, b] = conflict.writes;
  const wrote = t("multiuser.conflict.wrote", {
    a: NAMES[a.peer],
    a_text: a.text,
    a_stamp: stampLabel(a.stamp),
    b: NAMES[b.peer],
    b_text: b.text,
    b_stamp: stampLabel(b.stamp),
  });
  const win = winnerOf(conflict);
  const lose = win === a ? b : a;
  const why = win.stamp.clock === lose.stamp.clock ? t("multiuser.conflict.tie") : t("multiuser.conflict.later");
  const outcome = settled
    ? t("multiuser.conflict.resolved", { text: win.text, why, a: NAMES[a.peer], b: NAMES[b.peer] })
    : t("multiuser.conflict.resolving");
  return [wrote, outcome];
}

export function ConflictPanel(props: { state: Multiuser }): JSX.Element {
  const { session, rev, changed } = props.state;
  const lines = computed((): [string, string] | null => {
    rev();
    const c = session.conflict;
    return c ? story(c, session.conflictSettled()) : null;
  });
  return (
    <Section title={t("multiuser.conflict.title")}>
      <View class="flex-col gap-3">
        <View class="flex-row flex-wrap items-center gap-3">
          <Button
            variant="outline"
            size="small"
            onPress={() => {
              session.runConflict();
              changed();
            }}
          >
            {t("multiuser.conflict.run")}
          </Button>
          <Muted>{t("multiuser.conflict.note")}</Muted>
        </View>
        {lines() ? (
          <Card testID="mu-conflict">
            <Muted testID="mu-conflict-writes">{lines()?.[0] ?? ""}</Muted>
            <Text class="text-sm" testID="mu-conflict-outcome">{lines()?.[1] ?? ""}</Text>
          </Card>
        ) : null}
      </View>
    </Section>
  );
}
