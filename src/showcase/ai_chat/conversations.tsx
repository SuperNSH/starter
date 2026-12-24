import { View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { ListRow } from "../../ui/Nav";
import { Button } from "../../ui/Button";
import { PageScroll, PageTopRoom, pageBottom, pageTop } from "../../ui/Layout";
import { SectionTitle } from "../../ui/Text";
import { newConversation, open, UNTITLED } from "./state";
import type { Chat, Conversation } from "./state";
import { shownTitle } from "./labels";
import { preview } from "./markdown";
import * as design from "../../ui/Design";

export function previewOf(conversation: Conversation): string {
  const shown = [...conversation.messages].reverse().find((m) => m.text !== "");
  return shown ? preview(shown.text) : t("ai_chat.no_messages");
}

export function ConversationRow(props: { chat: Chat; conversation: () => Conversation; opened: () => void }): JSX.Element {
  const id = props.conversation().id;
  return (
    <ListRow
      title={shownTitle(props.conversation().title, UNTITLED)}
      detail={previewOf(props.conversation())}
      class={props.chat.current() === id ? "bg-accent" : undefined}
      onPress={() => {
        open(props.chat, id);
        props.opened();
      }}
    />
  );
}

export function ConversationList(props: { chat: Chat; onOpened?: () => void }): JSX.Element {
  const room = PageTopRoom();
  const opened = (): void => props.onOpened?.();
  return (
    <View class="flex-1" testID="ai_chat-conversations">
      <PageScroll top={0}>
        <View style={{ paddingTop: room() + pageTop() }}>
          <View class="flex-row items-center justify-between px-3 py-2">
            <SectionTitle>{t("ai_chat.chats")}</SectionTitle>
            <Button
              variant="outline"
              size="small"
              name={t("ai_chat.new_chat")}
              onPress={() => {
                newConversation(props.chat);
                opened();
              }}
            >
              {t("ai_chat.new_chat")}
            </Button>
        </View>
        </View>
        <View class="px-2 gap-0.5" style={{ paddingBottom: pageBottom(design.demo.list.bottom) }}>
          <Each of={props.chat.conversations()} key={(c) => c.id}>
            {(conversation) => <ConversationRow chat={props.chat} conversation={conversation} opened={opened} />}
          </Each>
        </View>
      </PageScroll>
    </View>
  );
}

