import { network, signal, untracked } from "nsh";
import * as config from "./config";
import { probe } from "../services/connectivity";
import { detailOf } from "../services/error";
import { spawnTask } from "./tasks";

export type Probe =
  | { readonly kind: "notChecked" }
  | { readonly kind: "off" }
  | { readonly kind: "checking" }
  | { readonly kind: "reachable"; readonly ms: number }
  | { readonly kind: "unreachable"; readonly why: string };

export interface Connectivity {
  readonly online: boolean;
  readonly network: string;
  readonly expensive: boolean;
  readonly constrained: boolean;
  readonly probe: Probe;
}

interface ProbeState {
  readonly probe: Probe;
  readonly ranOn: string;
}

const NOT_CHECKED: Probe = { kind: "notChecked" };

const state = signal<ProbeState>({ probe: NOT_CHECKED, ranOn: "" });

function kindName(kind: string): string {
  return kind.charAt(0).toUpperCase() + kind.slice(1);
}

export function status(): Connectivity {
  const current = network();
  const saved = state();
  const probe = saved.ranOn === current.kind || saved.probe.kind === "off" ? saved.probe : NOT_CHECKED;
  return {
    online: current.online && probe.kind !== "unreachable",
    network: kindName(current.kind),
    expensive: current.expensive,
    constrained: current.constrained,
    probe,
  };
}

export function online(): boolean {
  return status().online;
}

export function check(): void {
  const url = config.load().connectivityProbeUrl;
  const kind = untracked(network).kind;
  const set = (probe: Probe) => state.set({ probe, ranOn: kind });
  if (url === "") {
    set({ kind: "off" });
    return;
  }
  set({ kind: "checking" });
  spawnTask("connectivity-check", async () => {
    try {
      set({ kind: "reachable", ms: await probe(url) });
    } catch (error) {
      set({ kind: "unreachable", why: detailOf(error) });
    }
  });
}
