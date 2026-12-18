import { Application } from "nsh/desktop";
import { sleep } from "../services/time";
import * as nav from "../store/nav";
import * as session from "../store/session";
import { tasks } from "../store/tasks";

const TICK_MS = 50;

function running(): boolean {
  return tasks().some((task) => task.state === "running");
}

export function installShutdown(): () => void {
  const stop = Application.on("quit", async () => {
    nav.flushLastRoute();
    session.pauseRefresh();
    while (running()) await sleep(TICK_MS);
  });
  return stop;
}
