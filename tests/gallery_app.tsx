import { mount } from "nsh";
import type { JSX } from "nsh";
import { GallerySections } from "../src/showcase/gallery/view";
import { ToastHost } from "../src/ui/Toast";

function App(): JSX.Element {
  return (
    <>
      <GallerySections heading="UI gallery" blocks={null} />
      <ToastHost />
    </>
  );
}

mount(App);
