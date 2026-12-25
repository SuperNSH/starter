import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Bubble } from "../../../ui/Bubble";
import { Button } from "../../../ui/Button";
import { TextField } from "../../../ui/Field";
import { GroupCard } from "../../../ui/GroupCard";
import { Badge, Card, Divider, Section } from "../../../ui/Layout";
import { LikeButton } from "../../../ui/LikeButton";
import { NavRow } from "../../../ui/Nav";
import { Caption, Muted } from "../../../ui/Text";

interface Message {
  id: number;
  mine: boolean;
  body: string;
  time: string;
  likes: number;
  liked: boolean;
}

const ROOMS = [
  { name: "Ada Lovelace", who: "Ada" },
  { name: "Design", who: "Ada" },
  { name: "Ben", who: "Ben" },
] as const;

const SEED: Message[][] = [
  [
    { id: 1, mine: false, body: "Morning! Is the build green?", time: "09:12", likes: 1, liked: false },
    { id: 2, mine: true, body: "Green on all four platforms.", time: "09:13", likes: 0, liked: false },
    { id: 3, mine: false, body: "Ship it then 🚀", time: "09:13", likes: 2, liked: false },
  ],
  [
    { id: 1, mine: false, body: "The outline set is done.", time: "08:40", likes: 1, liked: false },
    { id: 2, mine: true, body: "Where can I see it?", time: "08:42", likes: 0, liked: false },
    { id: 3, mine: false, body: "New icons are in Figma", time: "08:43", likes: 2, liked: false },
  ],
  [
    { id: 1, mine: true, body: "Your notes are in the folder.", time: "08:15", likes: 0, liked: false },
    { id: 2, mine: false, body: "Thanks!", time: "08:16", likes: 1, liked: false },
  ],
];

export function badgeText(count: number): string {
  return count > 9 ? "9+" : String(count);
}

export function MessagingSection(): JSX.Element {
  const unread = signal([3, 12, 0]);
  const open = signal(0);
  const threads = signal<Message[][]>(SEED);
  const typing = signal(ROOMS.map(() => false));
  const draft = signal("");
  const total = () => unread().reduce((sum, n) => sum + n, 0);
  const thread = () => threads()[open()];
  const pick = (at: number) => () => {
    open.set(at);
    unread.update((list) => list.map((n, index) => (index === at ? 0 : n)));
  };
  const change = (room: number, next: (list: Message[]) => Message[]) =>
    threads.update((all) => all.map((list, index) => (index === room ? next(list) : list)));
  const add = (room: number, mine: boolean, body: string, time: string) =>
    change(room, (list) => [...list, { id: list.length + 1, mine, body, time, likes: 0, liked: false }]);
  const writes = (room: number, on: boolean) => typing.update((list) => list.map((was, index) => (index === room ? on : was)));
  const like = (id: number) => () =>
    change(open(), (list) => list.map((m) => (m.id === id ? { ...m, liked: !m.liked, likes: m.liked ? m.likes - 1 : m.likes + 1 } : m)));
  const send = () => {
    const body = draft().trim();
    if (body === "") return;
    const room = open();
    add(room, true, body, "09:20");
    draft.set("");
    writes(room, true);
    setTimeout(() => {
      writes(room, false);
      add(room, false, "Got it, thanks!", "09:21");
    }, 1500);
  };
  return (
    <Section title={t("gallery.messaging.title")}>
      <View class="flex-col gap-4">
        <GroupCard class="py-1">
          {ROOMS.map((room, at) => (
            <View class="w-full flex-col">
              {at > 0 ? <Divider /> : null}
              <NavRow
                label={room.name}
                selected={open() === at}
                testID={`messaging-room-${at}`}
                onPress={pick(at)}
                trailing={
                  <View class="flex-row items-center gap-2">
                    <Muted numberOfLines={1} style={{ maxWidth: 180 }}>{threads()[at][threads()[at].length - 1].body}</Muted>
                    <If when={unread()[at] > 0}>
                      <Badge tone="primary" class="self-center">{badgeText(unread()[at])}</Badge>
                    </If>
                  </View>
                }
              />
            </View>
          ))}
        </GroupCard>
        <Muted>{t("gallery.messaging.unread", { room: ROOMS[open()].name, n: total() })}</Muted>
        <Card testID="messaging-thread">
          {thread().map((m) => (
            <Bubble
              mine={m.mine}
              text={m.body}
              footer={
                <View class="flex-row items-center gap-2">
                  <Caption>{m.time}</Caption>
                  <LikeButton name={`Like message ${m.id}`} liked={m.liked} likes={m.likes} onPress={like(m.id)} />
                </View>
              }
            />
          ))}
          <If when={typing()[open()]}>
            <Muted>{t("gallery.messaging.typing", { name: ROOMS[open()].who })}</Muted>
          </If>
          <View class="flex-row gap-2">
            <View class="flex-1">
              <TextField value={draft()} onChange={(next: string) => draft.set(next)} onSubmit={send} placeholder={t("gallery.messaging.placeholder")} style={{ maxWidth: "100%" }} />
            </View>
            <Button variant="primary" size="small" disabled={draft().trim() === ""} onPress={send}>
              {t("gallery.messaging.send")}
            </Button>
          </View>
        </Card>
      </View>
    </Section>
  );
}
