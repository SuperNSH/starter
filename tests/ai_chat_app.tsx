import { mount, View } from "nsh";
import type { JSX } from "nsh";
import { AiChatPage } from "../src/showcase/ai_chat/view";

function App(): JSX.Element {
  return (
    <View class="flex-1">
      <AiChatPage />
    </View>
  );
}

mount(App);
