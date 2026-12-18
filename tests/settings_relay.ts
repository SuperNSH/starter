import { host } from "nsh";
import { appError } from "../src/services/error";
import { sleep } from "../src/services/time";
import { CONFIGURED, NOT_CONFIGURED, type Progress, type Release, type Support, type UpdateService, useForProcess } from "../src/services/updater";

interface Poll {
  received: number;
  total: number | null;
  done: boolean;
  error: string | null;
}

function call(method: string): Promise<unknown> {
  return host.call("updater", { method });
}

export class RelayUpdater implements UpdateService {
  support(): Support {
    return host.params.support === "notConfigured" ? NOT_CONFIGURED : CONFIGURED;
  }

  currentVersion(): string {
    return String(host.params.current ?? "0.0.0");
  }

  async check(): Promise<Release | null> {
    try {
      return (await call("check")) as Release | null;
    } catch (error) {
      throw appError("network", "The check failed").withDetail(String(error));
    }
  }

  async download(progress: Progress): Promise<void> {
    await call("download");
    for (;;) {
      const poll = (await call("progress")) as Poll;
      if (poll.error !== null) throw appError("network", "The download failed").withDetail(poll.error);
      progress(poll.received, poll.total);
      if (poll.done) return;
      await sleep(100);
    }
  }

  async installAndRestart(): Promise<void> {
    try {
      await call("install");
    } catch (error) {
      throw appError("install", "This run cannot replace itself").withDetail(String(error));
    }
  }
}

useForProcess(new RelayUpdater());
