import { mount } from "nsh";
import type { JSX } from "nsh";
import { GallerySections } from "../src/showcase/gallery/view";

function App(): JSX.Element {
  return <GallerySections heading="UI gallery" titles={null} />;
}

mount(App);
