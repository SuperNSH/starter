import { View } from "nsh";
import type { JSX } from "nsh";
import { Composer } from "./composer";
import { Header } from "./header";
import { Thread } from "./thread";
import type { Chat } from "./state";

export function ChatPane(props: { chat: Chat; onList?: () => void }): JSX.Element {
  return (
    <View class="flex-1">
      <Header chat={props.chat} onList={props.onList} />
      <Thread chat={props.chat} />
      <Composer chat={props.chat} />
    </View>
  );
}
