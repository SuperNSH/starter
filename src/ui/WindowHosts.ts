import { cleanup, effect, untracked } from "nsh";
import { currentWindow } from "nsh/desktop";
import type { WindowRef } from "nsh/desktop";
import { opensWindows } from "./Desktop";

interface Joined<Host> {
  host: Host;
  window: WindowRef | null;
}

export interface WindowHosts<Host> {
  join: (host: Host) => void;
  current: () => Host | undefined;
}

export function createWindowHosts<Host>(): WindowHosts<Host> {
  const latestFirst: Joined<Host>[] = [];
  const remove = (joined: Joined<Host>) => {
    const at = latestFirst.indexOf(joined);
    if (at >= 0) latestFirst.splice(at, 1);
  };
  const moveToFront = (joined: Joined<Host>) => {
    remove(joined);
    latestFirst.unshift(joined);
  };
  return {
    join: (host) => {
      const joined = { host, window: opensWindows() ? currentWindow() : null };
      latestFirst.unshift(joined);
      effect(() => {
        if (joined.window?.state()?.focused) moveToFront(joined);
      });
      cleanup(() => remove(joined));
    },
    current: () =>
      untracked(() => {
        const focused = latestFirst.find(({ window }) => window?.state()?.focused);
        const visible = () => latestFirst.find(({ window }) => window?.state()?.visible);
        const open = () => latestFirst.find(({ window }) => window !== null && window.state() !== null);
        return (focused ?? visible() ?? open() ?? latestFirst[0])?.host;
      }),
  };
}
