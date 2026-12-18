import { signal } from "nsh";
import type { Signal } from "nsh";
import { LiveSync } from "./live";
import { Session } from "./session";
import type { Point } from "./model";

export interface Multiuser {
  session: Session;
  sync: LiveSync;
  rev: Signal<number>;
  pointer: Signal<Point | null>;
  changed(): void;
  tick(): void;
}

export function createMultiuser(): Multiuser {
  const session = new Session();
  const sync = new LiveSync(session.site);
  const rev = signal(0);
  const pointer = signal<Point | null>(null);
  const changed = (): void => rev.set(rev() + 1);
  return {
    session,
    sync,
    rev,
    pointer,
    changed,
    tick() {
      session.tick();
      sync.pump(session, pointer());
      changed();
    },
  };
}
