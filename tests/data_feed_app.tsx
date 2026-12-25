import { mount, View } from "nsh";
import { FeedPage } from "../src/showcase/data/feed";
import { useFeed } from "../src/showcase/data/queries";
import { openPost } from "../src/showcase/data/state";

function App() {
  const feed = useFeed();
  return (
    <View class="flex-1 bg-background">
      <FeedPage feed={feed} selected={() => null} open={openPost} />
    </View>
  );
}

mount(App);
