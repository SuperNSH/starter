import { List, signal, View } from "nsh";
import type { JSX, ListRef } from "nsh";
import { t } from "nsh/i18n";
import { Bubble } from "../../ui/Bubble";
import { Button } from "../../ui/Button";
import { TextField } from "../../ui/Field";
import { Caption, Muted, SectionTitle } from "../../ui/Text";
import { history, newerPage, olderPage, ROOM_END, WINDOW_BOTTOM, WINDOW_TOP } from "./chat_data";
import type { Message } from "./chat_data";
import * as design from "../../ui/Design";

function Row(props: { message: () => Message }): JSX.Element {
  return (
    <View class="w-full">
      <Bubble mine={props.message().mine} text={props.message().body} footer={<Caption>{`msg ${props.message().id}`}</Caption>} />
    </View>
  );
}

export function ChatView(): JSX.Element {
  const ids = signal<number[]>(Array.from({ length: WINDOW_TOP - WINDOW_BOTTOM + 1 }, (_, i) => WINDOW_TOP - i));
  const olderUntil = signal(WINDOW_BOTTOM);
  const newerUntil = signal(WINDOW_TOP);
  const received = signal(ROOM_END);
  const sent = signal<Record<number, string>>({});
  const draft = signal("");
  let list: ListRef | null = null;
  const messageAt = (id: number): Message => {
    const body = sent()[id];
    return body === undefined ? history(id) : { id, body, mine: true };
  };
  const loadOlder = () => {
    const page = olderPage(olderUntil());
    if (page.length === 0) return;
    olderUntil.set(page[page.length - 1]);
    ids.set([...ids(), ...page]);
  };
  const loadNewer = () => {
    const page = newerPage(newerUntil(), received());
    if (page.length === 0) return;
    newerUntil.set(page[0]);
    ids.set([...page, ...ids()]);
  };
  const receive = () => received.set(received() + 1);
  const showLatest = () => {
    while (newerUntil() < received()) loadNewer();
    list?.scrollToIndex({ index: 0 });
  };
  const send = () => {
    const body = draft().trim();
    if (body === "") return;
    receive();
    sent.set({ ...sent(), [received()]: body });
    draft.set("");
    showLatest();
  };

  return (
    <View class="flex-1 gap-2">
      <SectionTitle>{t("lists.chat.title")}</SectionTitle>
      <View class="flex-row items-center gap-2">
        <Button testID="chat-receive" name={t("lists.chat.receive")} variant="outline" size="small" onPress={receive}>{t("lists.chat.receive")}</Button>
        <Button testID="chat-latest" name={t("lists.chat.latest")} variant="outline" size="small" onPress={showLatest}>{t("lists.chat.latest")}</Button>
        <Muted testID="chat-waiting">{t("lists.chat.waiting", { n: received() - newerUntil() })}</Muted>
      </View>
      <View class="flex-1">
        <List
          class="flex-1"
          inverted
          ref={(node: ListRef | null) => {
            list = node;
          }}
          testID="chat-list"
          each={ids()}
          estimatedItemSize={56}
          contentStyle={{ gap: design.space.sm, paddingHorizontal: design.space.xs }}
          keyExtractor={(id: number) => String(id)}
          onLoadMoreAtStart={loadNewer}
          onLoadMore={loadOlder}
        >
          {(id: () => number) => <Row message={() => messageAt(id())} />}
        </List>
      </View>
      <View class="flex-row gap-2">
        <TextField class="flex-1" style={{ maxWidth: "100%" }} testID="chat-draft" value={draft()} onChange={(text) => draft.set(text)} accessibilityLabel={t("lists.chat.message")} placeholder={t("lists.chat.message")} />
        <Button testID="chat-send" name={t("lists.chat.send")} variant="primary" size="small" disabled={draft().trim() === ""} onPress={send}>{t("lists.chat.send")}</Button>
      </View>
    </View>
  );
}
