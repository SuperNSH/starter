import { effect, untracked } from "nsh";
import { createNavStack, type NavStackState } from "nsh/base";
import { HOME, parse as parseSegments, parent as parentOf, type Route } from "../app/routes";
import { track as analyticsTrack } from "../services/analytics";
import * as config from "./config";
import { record } from "./undo";

const stack: NavStackState<Route> = createNavStack<Route>([HOME]);

let before: readonly Route[] = [];

function remember(): void {
  before = untracked(pushed);
}

export function stackState(): NavStackState<Route> {
  return stack;
}

export function routes(): readonly Route[] {
  return stack.routes();
}

export function pushed(): readonly Route[] {
  return stack.routes().slice(1);
}

export function depth(): number {
  return untracked(pushed).length;
}

export function current(): Route {
  const all = stack.routes();
  return all[all.length - 1] ?? HOME;
}

function pages(route: Route): Route[] {
  const parent = route === HOME ? null : parentOf(route);
  return parent !== null ? [HOME, parent, route] : [HOME, route];
}

function goToLabel(route: Route): string {
  const path = route === HOME ? "home" : route;
  return `Go to ${path.charAt(0).toUpperCase()}${path.slice(1)}`;
}

function trackOpen(route: Route): void {
  analyticsTrack("page_open", { page: route });
}

let presentSettings: ((route: Route) => void) | null = null;

export function setSettingsPresenter(present: ((route: Route) => void) | null): void {
  presentSettings = present;
}

export function isSettings(route: Route): boolean {
  return route === "settings" || route.startsWith("settings/");
}

export function open(route: Route): void {
  if (presentSettings !== null && isSettings(route)) {
    presentSettings(route);
    return;
  }
  record(goToLabel(route), { kind: "nav", routes: untracked(pushed) });
  trackOpen(route);
  stack.setRoutes(route === HOME ? [HOME] : pages(route));
  remember();
}

export function restore(route: Route): void {
  stack.setRoutes(route === HOME ? [HOME] : pages(route));
  remember();
}

export function replace(routes: readonly Route[]): void {
  stack.setRoutes([HOME, ...routes]);
  remember();
}

let pushesChildren = false;

export function setPushesChildren(on: boolean): void {
  pushesChildren = on;
}

export function pushChild(route: Route): boolean {
  if (pushesChildren) push(route);
  return pushesChildren;
}

export function push(route: Route): void {
  record(goToLabel(route), { kind: "nav", routes: untracked(pushed) });
  trackOpen(route);
  if (!untracked(pushed).includes(route)) stack.push(route);
  remember();
}

export function pushOnTop(route: Route): void {
  record(goToLabel(route), { kind: "nav", routes: untracked(pushed) });
  trackOpen(route);
  stack.push(route);
  remember();
}

type LeaveGuard = () => boolean;

let leaveGuards: readonly LeaveGuard[] = [];

export function guardLeaving(mayLeave: LeaveGuard): () => void {
  leaveGuards = [...leaveGuards, mayLeave];
  return () => {
    leaveGuards = leaveGuards.filter((guard) => guard !== mayLeave);
  };
}

export function pop(): void {
  const mayLeave = leaveGuards[leaveGuards.length - 1];
  if (mayLeave !== undefined && !mayLeave()) return;
  record("Go back", { kind: "nav", routes: untracked(pushed) });
  if (untracked(depth) > 0) stack.pop(1);
  remember();
}

export function truncate(depth: number): void {
  const kept = untracked(pushed);
  if (kept.length > depth) record("Go back", { kind: "nav", routes: kept });
  stack.setRoutes([HOME, ...kept.slice(0, depth)]);
  remember();
}

export function changed(routes: readonly Route[]): void {
  const now = routes.slice(1);
  if (now.length < before.length) record("Go back", { kind: "nav", routes: before });
  before = now;
}

export function restoreLastRoute(linked: boolean): void {
  if (!linked) {
    const segments = config.peek().lastRoute.split("/").filter((part) => part !== "");
    const route = parseSegments(segments);
    if (route !== null && route !== HOME) restore(route);
  }
  effect(() => {
    const path = current();
    untracked(() => saveRoute(path));
  });
}

export function flushLastRoute(): void {
  saveRoute(untracked(current));
}

function saveRoute(path: Route): void {
  if (config.unreadable()) return;
  const stored = config.peek();
  if (stored.lastRoute !== path) config.save({ ...stored, lastRoute: path });
}
