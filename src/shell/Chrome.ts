import { effect } from "nsh";
import { Menu, Window } from "nsh/desktop";
import * as nav from "../store/nav";
import { menus } from "./Menus";

export function showMainWindow(): void {
  const main = Window.get("main");
  if (main === null) return;
  main.show();
  main.focus();
}

export function installChrome(): void {
  let last = "";
  effect(() => {
    const route = nav.current();
    const items = menus();
    const key = JSON.stringify([route, items]);
    if (key === last) return;
    last = key;
    Menu.setApplicationMenu(items);
  });
}
