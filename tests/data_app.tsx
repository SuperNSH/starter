import { mount, signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { Button } from "../src/ui/Button";
import { DataPage } from "../src/showcase/data/view";
import { DataDevtoolsPage } from "../src/showcase/data/devtools";
import { dataClient, FEED_KEY } from "../src/showcase/data/queries";

/** Alternating wrappers, so a toggle remounts the page (a keyed View is not in the props). */
function PageEven(): JSX.Element {
  return <DataPage />;
}

function PageOdd(): JSX.Element {
  return <DataPage />;
}

function App(): JSX.Element {
  const live = signal(0);
  return (
    <View class="flex-1 bg-background">
      <View class="flex-row gap-2 p-2">
        <Button
          name="Remount feed"
          size="small"
          onPress={() => {
            dataClient.removeQueries({ queryKey: FEED_KEY });
            live.update((n) => n + 1);
          }}
        >
          <Text class="text-xs">Remount feed</Text>
        </Button>
      </View>
      <View class="flex-1">{() => (live() % 2 === 0 ? <PageEven /> : <PageOdd />)}</View>
      <View style={{ height: 300 }} class="border-t border-border">
        <DataDevtoolsPage />
      </View>
    </View>
  );
}

mount(App);
