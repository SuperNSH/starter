import { safeArea, signal, Text, View } from "nsh";
import type { JSX, ListRef, ReadonlyListSource } from "nsh";
import { List } from "nsh";
import { t } from "nsh/i18n";
import { Button } from "../../ui/Button";
import { PageTopRoom, pageBottom, pageTop } from "../../ui/Layout";
import { TextField } from "../../ui/Field";
import { Muted, SectionTitle } from "../../ui/Text";
import { history, Message, newerPage, olderPage, ROOM_END, WINDOW_BOTTOM, WINDOW_TOP } from "./chat_data";

function Row(props: { id: () => number }): JSX.Element {
  return <View class="w-full">{() => bubble(history(props.id()))}</View>;
}

function bubble(message: Message): JSX.Element {
  const side = message.mine ? "self-end items-end" : "self-start items-start";
  const surface = message.mine ? "bg-primary rounded-br" : "bg-card border border-border rounded-bl";
  const ink = message.mine ? "text-primary-foreground" : "text-card-foreground";
  return (
    <View class={side}>
      <View class={`rounded-lg px-3.5 py-2 ${surface}`}>
        <Text class={`text-sm ${ink}`}>{message.body}</Text>
      </View>
      <Text class="px-1 text-xs text-muted-foreground">{`msg ${message.id}`}</Text>
    </View>
  );
}

export function ChatView(props: { header: JSX.Element }): JSX.Element {
  const room = PageTopRoom();
  const ids = signal<number[]>(Array.from({ length: WINDOW_TOP - WINDOW_BOTTOM + 1 }, (_, i) => WINDOW_TOP - i));
  const olderUntil = signal(WINDOW_BOTTOM);
  const newerUntil = signal(WINDOW_TOP);
  const received = signal(ROOM_END);
  const draft = signal("");
  let list: ListRef | null = null;
  const source: ReadonlyListSource<number> = {
    get length() {
      return ids().length;
    },
    at: (index: number) => ids()[index],
  };
  const loadOlder = () => {
    const page = olderPage(olderUntil());
    if (page.length === 0) return;
    olderUntil.set(page[page.length - 1]);
    ids.set([...ids(), ...page]);
  };
  const loadNewer = (to: number) => {
    const page = newerPage(newerUntil(), to);
    if (page.length === 0) return;
    newerUntil.set(page[0]);
    ids.set([...page, ...ids()]);
  };
  const receive = () => received.set(received() + 1);
  const send = () => {
    if (draft().trim() === "") return;
    loadNewer(received());
    received.set(received() + 1);
    loadNewer(received());
    draft.set("");
  };

  return (
    <View
      class="flex-1 gap-2"
      style={{
        paddingTop: room() + pageTop(),
        paddingBottom: pageBottom(12),
        paddingLeft: 16 + safeArea().left,
        paddingRight: 16 + safeArea().right,
      }}
    >
      {props.header}
      <SectionTitle>{t("lists.chat.title")}</SectionTitle>
      <Muted>{t("lists.chat.note")}</Muted>
      <View class="flex-row gap-2">
        <Button testID="chat-receive" name={t("lists.chat.receive")} variant="outline" size="small" onPress={receive}>{t("lists.chat.receive")}</Button>
        <Button testID="chat-latest" name={t("lists.chat.latest")} variant="outline" size="small" onPress={() => list?.scrollToIndex({ index: 0 })}>{t("lists.chat.latest")}</Button>
      </View>
      <View class="flex-1">
        <List
          class="flex-1"
          inverted
          ref={(node: ListRef | null) => {
            list = node;
          }}
          testID="chat-list"
          each={source}
          estimatedItemSize={56}
          contentStyle={{ gap: 6, paddingHorizontal: 4 }}
          keyExtractor={(id: number) => String(id)}
          onLoadMoreAtStart={() => loadNewer(received())}
          onLoadMore={loadOlder}
        >
          {(id: () => number) => <Row id={id} />}
        </List>
      </View>
      <View class="flex-row gap-2">
        <TextField class="flex-1" testID="chat-draft" value={draft()} onChange={(text) => draft.set(text)} accessibilityLabel={t("lists.chat.message")} placeholder={t("lists.chat.message")} />
        <Button testID="chat-send" name={t("lists.chat.send")} variant="primary" size="small" disabled={draft().trim() === ""} onPress={send}>{t("lists.chat.send")}</Button>
      </View>
    </View>
  );
}
