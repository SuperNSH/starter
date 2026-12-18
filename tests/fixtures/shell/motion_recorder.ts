import { Storage } from "nsh";
import { setLayoutAnimator } from "../../../src/shell/Pane";

const asked: number[] = [];

setLayoutAnimator((ms) => {
  asked.push(ms);
  void Storage.setItem("shell.test.layout-animations", asked.join(","));
});
