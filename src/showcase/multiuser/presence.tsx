import { AvatarImage } from "../../ui/Avatar";
import { ChoiceButton } from "../../ui/Button";
import { Card, Section } from "../../ui/Layout";
import { Caption, RowLabel } from "../../ui/Text";
import { computed, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { NAMES } from "./session";
import type { Multiuser } from "./state";
import { peerTint } from "./labels";
import * as design from "../../ui/Design";

const FOLLOW_NAMES = ["", "Follow Ada", "Follow Ben", "Follow Cy"];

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
      <AvatarImage src={null} name={name} size={design.height.strip} tint={peerTint(props.peer)} />
      <View class="flex-col flex-1">
        <RowLabel>{name}</RowLabel>
        <Caption>{`${name} · ${status()}`}</Caption>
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
    <Section title={t("multiuser.presence.title")}>
      <Card testID="mu-presence">
        <View class="flex-row flex-wrap gap-x-6 gap-y-3">
          {NAMES.map((_, peer) => (
            <PeerChip state={props.state} peer={peer} />
          ))}
        </View>
        <Caption testID="mu-follow">{followLine()}</Caption>
      </Card>
    </Section>
  );
}
