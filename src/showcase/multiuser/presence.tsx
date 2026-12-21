import { ChoiceButton } from "../../ui/Button";
import { Card } from "../../ui/Layout";
import { Muted, SectionTitle } from "../../ui/Text";
import { computed, Text, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { NAMES } from "./session";
import type { Multiuser } from "./state";
import { peerTint } from "./labels";

const FOLLOW_NAMES = ["", "Follow Ada", "Follow Ben", "Follow Cy"];

function Avatar(props: { peer: number }): JSX.Element {
  return (
    <View class="size-8 rounded-full items-center justify-center" style={{ backgroundColor: peerTint(props.peer) }}>
      <Text class="text-sm font-semibold">{NAMES[props.peer].slice(0, 1)}</Text>
    </View>
  );
}

function PeerChip(props: { state: Multiuser; peer: number }): JSX.Element {
  const { session, rev, changed } = props.state;
  const name = NAMES[props.peer];
  const status = computed(() => {
    rev();
    if (props.peer > 0 && session.net.offline) return t("multiuser.peer.unreachable");
    return session.active(props.peer) ? t("multiuser.peer.active") : t("multiuser.peer.idle");
  });
  const following = computed(() => {
    rev();
    return session.follow === props.peer;
  });
  return (
    <View class="flex-row items-center gap-3 flex-1 min-w-[240px]">
      <Avatar peer={props.peer} />
      <View class="flex-col flex-1">
        <Text class="text-sm">{name}</Text>
        <Muted>{`${name} · ${status()}`}</Muted>
      </View>
      {props.peer > 0 ? (
        <ChoiceButton
          name={FOLLOW_NAMES[props.peer]}
          selected={following()}
          onPress={() => {
            session.follow = session.follow === props.peer ? null : props.peer;
            changed();
          }}
        >
          {following() ? t("multiuser.following") : t("multiuser.follow")}
        </ChoiceButton>
      ) : null}
    </View>
  );
}

export function Presence(props: { state: Multiuser }): JSX.Element {
  const { session, rev } = props.state;
  const followLine = computed(() => {
    rev();
    const peer = session.follow;
    return peer === null
      ? t("multiuser.follow_hint")
      : t("multiuser.following_note", { name: NAMES[peer] });
  });
  return (
    <Card testID="mu-presence">
      <SectionTitle>{t("multiuser.presence.title")}</SectionTitle>
      <View class="flex-row flex-wrap gap-x-6 gap-y-3">
        {NAMES.map((_, peer) => (
          <PeerChip state={props.state} peer={peer} />
        ))}
      </View>
      <Muted testID="mu-follow">{followLine()}</Muted>
    </Card>
  );
}
