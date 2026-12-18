import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { ConversationList } from "./conversations";
import { ChatPane } from "./pane";
import { createChat } from "./state";

const SIDE_BY_SIDE = 640;

export function AiChatPage(): JSX.Element {
  const chat = createChat();
  const width = signal(0);
  const listing = signal(false);
  return (
    <View class="flex-1 bg-background text-foreground" onLayout={(e) => width.set(e.bounds.size.width)}>
      {width() >= SIDE_BY_SIDE ? (
        <View class="flex-1 flex-row">
          <View class="w-[260px] border-r border-border">
            <ConversationList chat={chat} />
          </View>
          <ChatPane chat={chat} />
        </View>
      ) : listing() ? (
        <ConversationList chat={chat} onOpened={() => listing.set(false)} />
      ) : (
        <ChatPane chat={chat} onList={() => listing.set(true)} />
      )}
    </View>
  );
}
