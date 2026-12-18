import { t } from "nsh/i18n";
import type { TranslationKey } from "nsh/i18n";
import type { BadgeTone } from "../../ui/Layout";

export type Control = "battery" | "volume" | "brightness" | "wifi" | "bluetooth" | "dnd" | "lowPower";

export type Capability =
  | { readonly kind: "supported" }
  | { readonly kind: "simulated" }
  | { readonly kind: "unavailable"; readonly reason: string }
  | { readonly kind: "ask" };

export const SUPPORTED: Capability = { kind: "supported" };
export const SIMULATED: Capability = { kind: "simulated" };
export const ASK: Capability = { kind: "ask" };

export interface SystemState {
  readonly battery: number;
  readonly charging: boolean;
  readonly volume: number;
  readonly muted: boolean;
  readonly brightness: number;
  readonly wifi: boolean;
  readonly bluetooth: boolean;
  readonly dnd: boolean;
  readonly lowPower: boolean;
}

export interface Device {
  readonly name: string;
  readonly connected: boolean;
}

export interface Gated {
  readonly bluetooth: Capability;
  readonly dnd: Capability;
  readonly paired: readonly Device[];
}

export type Op =
  | { readonly kind: "volume"; readonly level: number }
  | { readonly kind: "muted"; readonly on: boolean }
  | { readonly kind: "brightness"; readonly level: number }
  | { readonly kind: "wifi"; readonly on: boolean }
  | { readonly kind: "bluetooth"; readonly on: boolean }
  | { readonly kind: "dnd"; readonly on: boolean }
  | { readonly kind: "charging"; readonly on: boolean };

export type SourceNote = "system.source.simulated_note" | "system.platform.note";

export interface SystemSource {
  name(): string;
  note(): SourceNote;
  capability(control: Control): Capability;
  hint(control: Control): string | null;
  allow(control: Control): void;
  paired(): readonly Device[];
  read(): SystemState;
  apply(op: Op): string | null;
  tick(seconds: number): void;
}

export function words(text: string): string {
  return text.startsWith("system.") ? t(text as TranslationKey) : text;
}

export function capabilityLabel(capability: Capability): string {
  switch (capability.kind) {
    case "supported":
      return t("system.capability.supported");
    case "simulated":
      return t("system.capability.simulated");
    case "unavailable":
      return t("system.capability.unavailable");
    case "ask":
      return t("system.capability.ask");
  }
}

export function capabilityTone(capability: Capability): BadgeTone {
  switch (capability.kind) {
    case "supported":
      return "success";
    case "simulated":
      return "warning";
    case "unavailable":
      return "neutral";
    case "ask":
      return "info";
  }
}

export function gatedOf(source: SystemSource): Gated {
  return { bluetooth: source.capability("bluetooth"), dnd: source.capability("dnd"), paired: source.paired() };
}

export function batteryLine(state: SystemState): string {
  const level = Math.round(state.battery);
  if (state.charging && level >= 100) return `${level}% · ${t("system.source.full")}`;
  if (state.charging) return `${level}% · ${t("system.source.charging")}`;
  return `${level}%`;
}

export function volumeLine(state: SystemState): string {
  if (state.muted || state.volume <= 0) return t("system.source.muted");
  return `${Math.round(state.volume)}%`;
}

const CHARGE_PER_SECOND = 1;
const DRAIN_PER_SECOND = 0.2;

function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

export class Simulated implements SystemSource {
  private state: SystemState = {
    battery: 72,
    charging: false,
    volume: 60,
    muted: false,
    brightness: 70,
    wifi: true,
    bluetooth: false,
    dnd: false,
    lowPower: false,
  };
  private bluetoothAllowed = false;
  private dndAllowed = false;

  name(): string {
    return "Simulated";
  }

  note(): SourceNote {
    return "system.source.simulated_note";
  }

  capability(control: Control): Capability {
    if (control === "lowPower") return { kind: "unavailable", reason: "system.source.no_power_mode" };
    if (control === "bluetooth" && !this.bluetoothAllowed) return ASK;
    if (control === "dnd" && !this.dndAllowed) return ASK;
    return SIMULATED;
  }

  hint(): string | null {
    return null;
  }

  allow(control: Control): void {
    if (control === "bluetooth") this.bluetoothAllowed = true;
    if (control === "dnd") this.dndAllowed = true;
  }

  paired(): readonly Device[] {
    if (!this.bluetoothAllowed) return [];
    return [
      { name: "AirPods Pro", connected: true },
      { name: "Magic Keyboard", connected: false },
    ];
  }

  read(): SystemState {
    return { ...this.state };
  }

  apply(op: Op): string | null {
    if (op.kind === "bluetooth" && !this.bluetoothAllowed) return t("system.source.allow_first");
    if (op.kind === "dnd" && !this.dndAllowed) return t("system.source.allow_first");
    const s = this.state;
    switch (op.kind) {
      case "volume": {
        if (!Number.isFinite(op.level)) return t("system.source.not_a_level", { v: String(op.level) });
        const volume = clamp(op.level, 0, 100);
        this.state = { ...s, volume, muted: volume > 0 ? false : s.muted };
        return null;
      }
      case "brightness": {
        if (!Number.isFinite(op.level)) return t("system.source.not_a_level", { v: String(op.level) });
        this.state = { ...s, brightness: clamp(op.level, 0, 100) };
        return null;
      }
      case "muted":
        this.state = { ...s, muted: op.on };
        return null;
      case "wifi":
        this.state = { ...s, wifi: op.on };
        return null;
      case "bluetooth":
        this.state = { ...s, bluetooth: op.on };
        return null;
      case "dnd":
        this.state = { ...s, dnd: op.on };
        return null;
      case "charging":
        this.state = { ...s, charging: op.on };
        return null;
    }
  }

  tick(seconds: number): void {
    const s = this.state;
    const battery = s.charging
      ? Math.min(100, s.battery + CHARGE_PER_SECOND * seconds)
      : Math.max(0, s.battery - DRAIN_PER_SECOND * seconds);
    this.state = { ...s, battery };
  }
}
