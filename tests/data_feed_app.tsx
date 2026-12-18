import { mount, View } from "nsh";
import { FeedPage } from "../src/showcase/data/feed";

function App() {
  return (
    <View class="flex-1 bg-background">
      <FeedPage />
    </View>
  );
}

mount(App);
