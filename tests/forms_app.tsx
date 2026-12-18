import { mount, Text, View } from "nsh";
import { createNavStack, NavPage, NavStack } from "nsh/base";
import { FormsRoot } from "../src/showcase/forms/view";

type Route = "home" | "forms";

function Home() {
  return (
    <NavPage testID="forms-home" headerTitle={<Text>Home</Text>}>
      <View class="p-4">
        <Text>Nothing here yet</Text>
      </View>
    </NavPage>
  );
}

function App() {
  const stack = createNavStack<Route>(["home", "forms"]);
  return (
    <NavStack state={stack} testID="forms-harness" class="flex-1">
      {(route) => (route === "home" ? <Home /> : <FormsRoot onExit={() => stack.pop()} />)}
    </NavStack>
  );
}

mount(App);
