import { HOME, parent, type Route } from "../app/routes";
import * as nav from "../store/nav";

export function currentIn(listed: readonly Route[]): Route {
  const stack = nav.routes();
  for (let at = stack.length - 1; at >= 0; at -= 1) {
    const route = stack[at];
    if (listed.includes(route)) return route;
    const above = parent(route);
    if (above !== null && listed.includes(above)) return above;
  }
  return HOME;
}
