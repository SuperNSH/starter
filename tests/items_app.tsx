import { mount, View } from "nsh";
import { Button } from "../src/ui/Button";
import { ItemsPage } from "../src/pages/items/view";
import { itemsClient } from "../src/pages/items/queries";
import { setEmpty, setFailEvery } from "../src/services/fakeApi";

setFailEvery(1);

function App() {
  return (
    <View class="flex-1 bg-background">
      <View class="flex-row flex-wrap gap-2 p-2">
        <Button variant="outline" size="small" name="Fail all" onPress={() => setFailEvery(1)}>
          Fail all
        </Button>
        <Button variant="outline" size="small" name="Fail none" onPress={() => setFailEvery(0)}>
          Fail none
        </Button>
        <Button variant="outline" size="small" name="Empty" onPress={() => setEmpty(true)}>
          Empty
        </Button>
        <Button variant="outline" size="small" name="Reload" onPress={() => void itemsClient.refetchQueries()}>
          Reload
        </Button>
      </View>
      <ItemsPage />
    </View>
  );
}

mount(App);
