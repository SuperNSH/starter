import { View } from "nsh";
import type { JSX } from "nsh";
import { FeedPage } from "./feed";
import { PostDetail } from "./item";
import { presented } from "./state";

export function DataPage(): JSX.Element {
  return (
    <View class="flex-1">
      <FeedPage />
      {presented() === null ? null : (
        <View class="absolute inset-0 bg-background">
          <PostDetail id={presented() ?? 0} withBack={true} />
        </View>
      )}
    </View>
  );
}
