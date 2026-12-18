import { mount } from "nsh";
import type { JSX } from "nsh";
import { GalleryPage } from "../src/showcase/gallery/view";

function App(): JSX.Element {
  return <GalleryPage />;
}

mount(App);
