import { mount, View } from "nsh";
import type { JSX } from "nsh";
import { ImageEditorPage } from "../src/showcase/image_editor/view";

function App(): JSX.Element {
  return (
    <View class="flex-1">
      <ImageEditorPage />
    </View>
  );
}

mount(App);
