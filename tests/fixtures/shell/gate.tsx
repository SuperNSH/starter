import { NavPage, NavStack, createNavStack } from "nsh/base";
import { Text, View, effect, mount } from "nsh";
import { FirstRunPage, isDone } from "../../../src/shell/FirstRun";
import { loadConfig } from "../../../src/store/config";

type Step = "welcome" | "past";

function Past() {
  return (
    <NavPage title="Past">
      <View class="flex-1">
        <Text>Past the welcome</Text>
      </View>
    </NavPage>
  );
}

function Gate() {
  const nav = createNavStack<Step>([]);
  effect(() => {
    void isDone().then((done) => nav.setRoutes([done ? "past" : "welcome"]));
  });
  return (
    <NavStack state={nav} class="flex-1">
      {(step) => (step === "welcome" ? <FirstRunPage onComplete={() => nav.setRoutes(["past"])} /> : <Past />)}
    </NavStack>
  );
}

void loadConfig().then(() => mount(() => <View class="flex-1"><Gate /></View>));
