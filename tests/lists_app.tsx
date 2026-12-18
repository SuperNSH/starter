import { mount, View } from "nsh";
import type { JSX } from "nsh";
import { ListsPage } from "../src/showcase/lists/view";

function App(): JSX.Element {
  return (
    <View class="flex-1 bg-background">
      <ListsPage />
    </View>
  );
}

mount(App);
