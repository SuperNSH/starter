import { Signal, Storage, signal } from "nsh";
import { nowMs } from "../../services/time";
import { notify } from "../../ui/Toast";
import { defaultBoard, saveBoard, type Board } from "./catalog";
import { liveMetrics, recordSample, simulatedMetrics, stepMetrics, type Metrics, type Sample } from "./metrics";
import { gatedOf, type Control, type Gated, type Op, type SystemSource, type SystemState } from "./source";

const BLUETOOTH_KEY = "system.bluetooth";

export async function bluetoothRemembered(): Promise<boolean> {
  return (await Storage.getItem(BLUETOOTH_KEY)) === "shown";
}

function rememberBluetooth(): void {
  void Storage.setItem(BLUETOOTH_KEY, "shown").catch(() => undefined);
}

export interface SystemModel {
  readonly source: SystemSource;
  readonly live: boolean;
  readonly state: Signal<SystemState>;
  readonly gated: Signal<Gated>;
  readonly metrics: Signal<Metrics>;
  readonly now: Signal<number>;
  readonly board: Signal<Board>;
  apply(op: Op): void;
  allow(control: Control): void;
  editBoard(edit: (board: Board) => Board): void;
  onSample(sample: Sample): void;
  tick(): void;
}

export function createSystemModel(source: SystemSource, live: boolean): SystemModel {
  const state = signal(source.read());
  let lastGated = JSON.stringify(gatedOf(source));
  const gated = signal(gatedOf(source));
  const metrics = signal(live ? liveMetrics() : simulatedMetrics());
  const now = signal(nowMs());
  const board = signal(defaultBoard());
  let latest: Sample | null = null;

  const sync = (): void => {
    state.set(source.read());
    const next = gatedOf(source);
    const key = JSON.stringify(next);
    if (key !== lastGated) {
      lastGated = key;
      gated.set(next);
    }
  };

  return {
    source,
    live,
    state,
    gated,
    metrics,
    now,
    board,
    apply(op: Op): void {
      const error = source.apply(op);
      if (error !== null) notify(error);
      sync();
    },
    allow(control: Control): void {
      source.allow(control);
      if (control === "bluetooth") rememberBluetooth();
      sync();
    },
    editBoard(edit: (current: Board) => Board): void {
      const next = edit(board());
      board.set(next);
      saveBoard(next);
    },
    onSample(sample: Sample): void {
      latest = sample;
    },
    tick(): void {
      now.set(nowMs());
      source.tick(1);
      sync();
      if (!live) {
        metrics.update(stepMetrics);
        return;
      }
      const sample = latest;
      if (sample !== null) {
        metrics.update((m) => recordSample(m, sample));
        latest = null;
      }
    },
  };
}
