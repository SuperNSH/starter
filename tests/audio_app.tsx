import { mount } from "nsh";
import { useMemoryRecorderForProcess } from "../src/services/microphone";
import { AudioPage } from "../src/showcase/audio/view";

useMemoryRecorderForProcess();

function App() {
  return <AudioPage />;
}

mount(App);
