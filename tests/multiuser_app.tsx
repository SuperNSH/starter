import { mount, View } from "nsh";
import type { JSX } from "nsh";
import { installSocket } from "./multiuser_socket";
import { MultiuserPage } from "../src/showcase/multiuser/view";

installSocket();

function App(): JSX.Element {
  return (
    <View class="flex-1">
      <MultiuserPage />
    </View>
  );
}

mount(App);
