import { mount, signal, Text, View } from "nsh";
import type { JSX } from "nsh";
import { Button } from "../src/ui/Button";
import { InspectorCard } from "../src/showcase/query_lab/inspector";
import { MutationCard } from "../src/showcase/query_lab/mutation";

function App(): JSX.Element {
  const shown = signal(true);
  return (
    <View class="flex-1 bg-background">
      <View class="flex-row gap-2 p-2">
        <Button name="Toggle card" size="small" onPress={() => shown.update((on) => !on)}>
          <Text class="text-xs">Toggle card</Text>
        </Button>
      </View>
      <View style={{ height: 360 }}>{() => (shown() ? <MutationCard /> : null)}</View>
      <View class="flex-1">
        <InspectorCard />
      </View>
    </View>
  );
}

mount(App);
