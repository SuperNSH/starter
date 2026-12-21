import { View } from "nsh";
import type { JSX } from "nsh";
import { Composer } from "./composer";
import { Thread } from "./thread";
import type { Chat } from "./state";

export function ChatPane(props: { chat: Chat; onList?: () => void }): JSX.Element {
  return (
    <View class="flex-1">
      <Thread chat={props.chat} onList={props.onList} />
      <Composer chat={props.chat} />
    </View>
  );
}
