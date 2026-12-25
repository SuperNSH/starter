import { View } from "nsh";
import type { JSX } from "nsh";
import { FeedPage } from "./feed";

export function DataPage(): JSX.Element {
  return (
    <View class="flex-1">
      <FeedPage />
    </View>
  );
}
