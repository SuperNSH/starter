import { signal, View } from "nsh";
import type { JSX } from "nsh";
import { ConversationList } from "./conversations";
import { ChatPane } from "./pane";
import { createChat } from "./state";
import * as design from "../../ui/Design";

export function AiChatPage(): JSX.Element {
  const chat = createChat();
  const width = signal(0);
  const listing = signal(false);
  return (
    <View class="flex-1 bg-background text-foreground" onLayout={(e) => width.set(e.bounds.size.width)}>
      {width() >= design.layout.wideContent ? (
        <View class="flex-1 flex-row">
          <View class="border-r border-border" style={{ width: design.settings.sidebar }}>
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
