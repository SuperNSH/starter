import { Clipboard, List, token, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { Bubble } from "../../ui/Bubble";
import { Button } from "../../ui/Button";
import * as design from "../../ui/Design";
import { PageScrolled, PageTopRoom, pageTop } from "../../ui/Layout";
import { Body, Caption, Muted } from "../../ui/Text";
import { EmptyState } from "../../ui/States";
import { notify } from "../../ui/Toast";
import { Header } from "./header";
import { modelTitle } from "./labels";
import { clockTime } from "./state";
import type { Chat, Message } from "./state";
import { messagesOf, regenerate, ask } from "./state";
import { parse } from "./markdown";
import { Blocks } from "./render";

const SCROLLED_AFTER = 4;
const END_GAP = 8;

function suggestions(): string[] {
  return [t("ai_chat.suggest.rust"), t("ai_chat.suggest.weekend"), t("ai_chat.suggest.markdown"), t("ai_chat.suggest.error")];
}

export function Thread(props: { chat: Chat; onList?: () => void }): JSX.Element {
  const room = PageTopRoom();
  return (
    <View class="flex-1">
      {messagesOf(props.chat).length === 0 ? (
        <View class="flex-1" style={{ paddingTop: room() + pageTop() }}>
          <Header chat={props.chat} onList={props.onList} />
          <Suggestions chat={props.chat} />
        </View>
      ) : (
        <MessageList chat={props.chat} onList={props.onList} />
      )}
    </View>
  );
}

function Suggestions(props: { chat: Chat }): JSX.Element {
  return (
    <View class="flex-1 justify-center">
      <EmptyState
        title={t("ai_chat.empty.title")}
        action={
          <View class="flex-row flex-wrap justify-center gap-2 max-w-[520px]">
            {suggestions().map((prompt) => (
              <Button variant="outline" size="medium" name={prompt} onPress={() => ask(props.chat, prompt)}>
                {prompt}
              </Button>
            ))}
          </View>
        }
      />
    </View>
  );
}

function MessageList(props: { chat: Chat; onList?: () => void }): JSX.Element {
  const room = PageTopRoom();
  const report = PageScrolled();
  return (
    <List
      testID="ai_chat-messages"
      class="flex-1"
      contentStyle={{ gap: design.space.lg }}
      each={messagesOf(props.chat)}
      keyExtractor={(m) => String(m.id)}
      initialScrollAtEnd={true}
      onScroll={(e) => report(e.offset.y > SCROLLED_AFTER)}
      scrollbarInset={{ top: room() }}
      header={
        <View style={{ paddingTop: room() + pageTop() }}>
          <Header chat={props.chat} onList={props.onList} />
        </View>
      }
      footer={<View style={{ height: END_GAP }} />}
    >
      {(message, index) => (
        <MessageRow
          chat={props.chat}
          message={message}
          last={() => index() === messagesOf(props.chat).length - 1}
        />
      )}
    </List>
  );
}

function MessageRow(props: { chat: Chat; message: () => Message; last: () => boolean }): JSX.Element {
  return (
    <View style={{ paddingHorizontal: design.sized(design.space.page) }}>
      {props.message().role === "user" ? (
        <Bubble mine text={props.message().text} footer={<Caption>{`${t("ai_chat.you")} · ${clockTime(props.message().atMs)}`}</Caption>} />
      ) : (
        <Assistant chat={props.chat} message={props.message} last={props.last} />
      )}
    </View>
  );
}

function Assistant(props: { chat: Chat; message: () => Message; last: () => boolean }): JSX.Element {
  const status = (): string => props.message().status;
  return (
    <View class="w-full gap-2">
      <Caption>{`${modelTitle(props.message().model)} · ${clockTime(props.message().atMs)}`}</Caption>
      <View style={{ maxWidth: design.layout.textMax }}>{status() === "thinking" ? <Typing /> : <Blocks blocks={parse(props.message().text)} />}</View>
      {status() === "failed" ? <Failure chat={props.chat} /> : null}
      {status() === "done" || status() === "stopped" ? (
        <Actions chat={props.chat} message={props.message} last={props.last} />
      ) : null}
    </View>
  );
}

function Typing(): JSX.Element {
  return (
    <View accessible={true} accessibilityLabel={t("ai_chat.typing")}>
      <Muted>{t("ai_chat.thinking")}</Muted>
    </View>
  );
}

function Failure(props: { chat: Chat }): JSX.Element {
  return (
    <View class="flex-row flex-wrap items-center gap-3">
      <Body class="flex-1" style={{ color: token("destructive") }}>
        {t("ai_chat.failed")}
      </Body>
      <Button
        variant="outline"
        size="small"
        name={t("ai_chat.retry_reply")}
        disabled={props.chat.busy() !== null}
        onPress={() => regenerate(props.chat)}
      >
        {t("ai_chat.retry")}
      </Button>
    </View>
  );
}

function Actions(props: { chat: Chat; message: () => Message; last: () => boolean }): JSX.Element {
  return (
    <View class="flex-row items-center gap-1">
      {props.message().status === "stopped" ? (
        <View class="pr-2">
          <Muted>{t("ai_chat.stopped")}</Muted>
        </View>
      ) : null}
      <Button
        variant="ghost"
        size="small"
        name={t("ai_chat.copy")}
        onPress={() => {
          void Clipboard.writeText(props.message().text);
          notify(t("ai_chat.reply_copied"));
        }}
      >
        {t("ai_chat.copy")}
      </Button>
      {props.last() ? (
        <Button
          variant="ghost"
          size="small"
          name={t("ai_chat.regenerate")}
          disabled={props.chat.busy() !== null}
          onPress={() => regenerate(props.chat)}
        >
          {t("ai_chat.regenerate")}
        </Button>
      ) : null}
    </View>
  );
}
