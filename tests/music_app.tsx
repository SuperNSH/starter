import { mount } from "nsh";
import { installPlayers } from "./music_players";
import { MusicPage } from "../src/showcase/music/view";

installPlayers();

function App() {
  return <MusicPage />;
}

mount(App);
