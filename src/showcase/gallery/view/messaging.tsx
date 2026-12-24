import { Image, signal, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Button, ChoiceButton } from "../../../ui/Button";
import { TextField } from "../../../ui/Field";
import { Badge, Card, Section } from "../../../ui/Layout";
import { HEART, svgUri } from "../../../ui/Icons";
import { Body, Muted } from "../../../ui/Text";
import { RADIUS_CARD, withAlpha } from "../../../ui/Tokens";
import * as design from "../../../ui/Design";

interface Message {
  id: number;
  mine: boolean;
  body: string;
  time: string;
  likes: number;
  liked: boolean;
}

const ROOMS = [
  { name: "Ada Lovelace", last: "Ship it then 🚀" },
  { name: "Design", last: "New icons are in Figma" },
  { name: "Ben", last: "Thanks!" },
];

const SEED: Message[] = [
  { id: 1, mine: false, body: "Morning! Is the build green?", time: "09:12", likes: 1, liked: false },
  { id: 2, mine: true, body: "Green on all four platforms.", time: "09:13", likes: 0, liked: false },
  { id: 3, mine: false, body: "Ship it then 🚀", time: "09:13", likes: 2, liked: false },
];

export function badgeText(count: number): string {
  return count > 9 ? "9+" : String(count);
}

export function MessagingSection(): JSX.Element {
  const unread = signal([3, 12, 0]);
  const open = signal(0);
  const thread = signal<Message[]>(SEED);
  const draft = signal("");
  const typing = signal(false);
  const total = () => unread().reduce((sum, n) => sum + n, 0);
  const pick = (at: number) => () => {
    open.set(at);
    unread.update((list) => list.map((n, index) => (index === at ? 0 : n)));
  };
  const like = (id: number) => () =>
    thread.update((list) =>
      list.map((m) => (m.id === id ? { ...m, liked: !m.liked, likes: m.liked ? m.likes - 1 : m.likes + 1 } : m)),
    );
  const send = () => {
    const body = draft().trim();
    if (body === "") return;
    thread.update((list) => [...list, { id: list.length + 1, mine: true, body, time: "09:20", likes: 0, liked: false }]);
    draft.set("");
    typing.set(true);
    setTimeout(() => {
      typing.set(false);
      thread.update((list) => [
        ...list,
        { id: list.length + 1, mine: false, body: "Got it, thanks!", time: "09:21", likes: 0, liked: false },
      ]);
    }, 1500);
  };
  return (
    <Section title={t("gallery.messaging.title")}>
      <View class="flex-col gap-4">
        <View class="gap-2">
          {ROOMS.map((room, at) => (
            <ChoiceButton name={room.name} selected={open() === at} onPress={pick(at)} testID={`messaging-room-${at}`} style={{ paddingVertical: 12, paddingHorizontal: 12, borderRadius: RADIUS_CARD }}>
              <View class="w-full flex-row items-center gap-3">
                <View class="flex-1 items-start">
                  <Body>{room.name}</Body>
                  <Muted>{room.last}</Muted>
                </View>
                <If when={unread()[at] > 0}>
                  <Badge tone="primary" class="self-center">{badgeText(unread()[at])}</Badge>
                </If>
              </View>
            </ChoiceButton>
          ))}
        </View>
        <Muted>{t("gallery.messaging.unread", { room: ROOMS[open()].name, n: total() })}</Muted>
        <Card testID="messaging-thread">
          {thread().map((m) => (
            <View class={`gap-1 ${m.mine ? "items-end" : "items-start"}`}>
              <View class="max-w-[280px] rounded-(--radius-card) px-3 py-2" style={{ backgroundColor: m.mine ? withAlpha(token("primary"), 0.16) : token("muted") }}>
                <Body>{m.body}</Body>
              </View>
              <View class="flex-row items-center gap-2">
                <Muted>{m.time}</Muted>
                <Button variant="outline" size="small" name={`Like message ${m.id}`} onPress={like(m.id)}>
                  <View class="flex-row items-center gap-1">
                    <Image src={svgUri(HEART)} style={{ width: design.showcase.icon.small, height: design.showcase.icon.small, tintColor: token("foreground") }} />
                    <Body>{String(m.likes)}</Body>
                  </View>
                </Button>
              </View>
            </View>
          ))}
          <If when={typing()}>
            <Muted>{t("gallery.messaging.typing")}</Muted>
          </If>
          <View class="flex-row gap-2">
            <View class="flex-1">
              <TextField value={draft()} onChange={(next: string) => draft.set(next)} placeholder={t("gallery.messaging.placeholder")} />
            </View>
            <Button variant="primary" size="small" onPress={send}>
              {t("gallery.messaging.send")}
            </Button>
          </View>
        </Card>
      </View>
    </Section>
  );
}
