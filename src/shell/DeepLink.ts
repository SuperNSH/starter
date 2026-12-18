import { UrlScheme } from "nsh";
import { Application } from "nsh/desktop";
import { SCHEME, fromUrl, type Route } from "../app/routes";
import * as nav from "../store/nav";
import { showMainWindow } from "./Chrome";

let pending: string | null = null;

export function fromLaunch(url: string): void {
  if (pending === null) pending = url;
}

export function open(url: string): Route | null {
  const route = fromUrl(url);
  if (route !== null) nav.open(route);
  return route;
}

export function linkIn(args: readonly string[]): string | null {
  return args.find((arg) => arg.startsWith(SCHEME)) ?? null;
}

export function hasPendingLink(): boolean {
  return pending !== null;
}

export function openPendingLink(): void {
  if (pending !== null) open(pending);
}

export function listenForLinks(): () => void {
  const stopOpens = UrlScheme.on("open", ({ url }) => {
    open(url);
  });
  const stopLaunches = Application.on("secondInstance", (launch) => {
    showMainWindow();
    const url = linkIn(launch.args);
    if (url !== null) open(url);
  });
  return () => {
    stopOpens();
    stopLaunches();
  };
}
