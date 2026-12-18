import { effect, mount, signal, Text, View } from "nsh";
import { Window } from "nsh/desktop";
import { System } from "starter-native";

function Scene() {
  const ticks = signal(0);
  const samples = signal(0);
  effect(() => {
    const stop = System.watch(() => ticks.set(ticks() + 1));
    const stopMetrics = System.watchMetrics(() => samples.set(samples() + 1));
    return () => {
      stop();
      stopMetrics();
    };
  });
  return (
    <View style={{ flex: 1, paddingTop: 40 }}>
      <Text>{`ticks:${ticks()}`}</Text>
      <Text>{`samples:${samples()}`}</Text>
    </View>
  );
}

mount(() => <Window id="main">{Scene}</Window>);
