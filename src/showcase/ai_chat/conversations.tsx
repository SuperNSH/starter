import { View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { ListRow } from "../../ui/Nav";
import { Button } from "../../ui/Button";
import { PageScroll, pageBottom, pageTop } from "../../ui/Layout";
import { SectionTitle } from "../../ui/Text";
import { messagesOf, newConversation, open, UNTITLED } from "./state";
import type { Chat, Conversation } from "./state";
import { shownTitle } from "./labels";
import { preview } from "./markdown";
import * as design from "../../ui/Design";

export function previewOf(conversation: Conversation): string {
  const shown = [...conversation.messages].reverse().find((m) => m.text !== "");
  return shown ? preview(shown.text) : t("ai_chat.no_messages");
}

export function ConversationRow(props: { chat: Chat; conversation: () => Conversation; first: boolean; opened: () => void }): JSX.Element {
  const id = props.conversation().id;
  return (
    <ListRow
      title={shownTitle(props.conversation().title, UNTITLED)}
      detail={previewOf(props.conversation())}
      first={props.first}
      selected={props.chat.current() === id}
      onPress={() => {
        open(props.chat, id);
        props.opened();
      }}
    />
  );
}

export function ConversationList(props: { chat: Chat; onOpened?: () => void }): JSX.Element {
  const opened = (): void => props.onOpened?.();
  const alreadyNew = (): boolean => props.onOpened === undefined && messagesOf(props.chat).length === 0;
  return (
    <View class="flex-1" testID="ai_chat-conversations">
      <PageScroll top={0}>
        <View style={{ paddingTop: pageTop() }}>
          <View class="flex-row items-center justify-between py-2 pr-3" style={{ paddingLeft: design.sized(design.space.page) }}>
            <SectionTitle>{t("ai_chat.chats")}</SectionTitle>
            <Button
              variant="outline"
              size="small"
              name={t("ai_chat.new_chat")}
              disabled={alreadyNew()}
              onPress={() => {
                newConversation(props.chat);
                opened();
              }}
            >
              {t("ai_chat.new_chat")}
            </Button>
          </View>
        </View>
        <View class="pr-3" style={{ paddingLeft: design.sized(design.space.page), paddingBottom: pageBottom(design.space.md) }}>
          <Each of={props.chat.conversations()} key={(c) => c.id}>
            {(conversation, index) => <ConversationRow chat={props.chat} conversation={conversation} first={index() === 0} opened={opened} />}
          </Each>
        </View>
      </PageScroll>
    </View>
  );
}

