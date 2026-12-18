import { System } from "starter-native";
import type { Bluetooth, FocusAccess, Reading, SystemValue } from "starter-native";
import { t } from "nsh/i18n";
import { describe } from "../../services/error";
import { simulatedForProcess } from "../../services/system";
import { ASK, Simulated, SIMULATED, SUPPORTED, type Capability, type Control, type Device, type Op, type SourceNote, type SystemSource, type SystemState } from "./source";

const FOCUS_DENIED = "system.platform.focus_denied";
const FOCUS_RESTRICTED = "system.platform.focus_restricted";
const FOCUS_MISSING = "system.platform.focus_missing";

type BluetoothRead = { readonly ok: true; readonly value: Bluetooth } | { readonly ok: false; readonly reason: string };

function readBluetooth(): BluetoothRead {
  try {
    return { ok: true, value: System.bluetooth() };
  } catch (error) {
    return { ok: false, reason: describe(error) };
  }
}

function focusCapability(focus: FocusAccess): Capability {
  switch (focus) {
    case "notAsked":
      return ASK;
    case "allowed":
      return SUPPORTED;
    case "denied":
      return { kind: "unavailable", reason: FOCUS_DENIED };
    case "restricted":
      return { kind: "unavailable", reason: FOCUS_RESTRICTED };
    case "missing":
      return { kind: "unavailable", reason: FOCUS_MISSING };
  }
}

function valueOf(control: Control): SystemValue | null {
  switch (control) {
    case "battery":
      return "battery";
    case "volume":
      return "volume";
    case "brightness":
      return "brightness";
    case "wifi":
      return "wifi";
    case "lowPower":
      return "lowPower";
    case "bluetooth":
    case "dnd":
      return null;
  }
}

export class Platform implements SystemSource {
  private readonly platformName: string;
  private first: Reading;
  private now: Reading;
  private readonly base = new Simulated();
  private bluetooth: BluetoothRead | null;
  private focus: FocusAccess = "missing";
  private focused: boolean | null = null;

  constructor(platformName: string) {
    this.platformName = platformName;
    this.first = System.read();
    this.now = this.first;
    this.bluetooth = System.BLUETOOTH_PROMPTS ? null : readBluetooth();
    this.refreshFocus();
  }

  name(): string {
    return this.platformName;
  }

  note(): SourceNote {
    return "system.platform.note";
  }

  capability(control: Control): Capability {
    if (control === "bluetooth") {
      const bt = this.bluetooth;
      if (bt === null) return ASK;
      return bt.ok ? SUPPORTED : { kind: "unavailable", reason: bt.reason };
    }
    if (control === "dnd") return focusCapability(this.focus);
    const value = valueOf(control);
    if (value === null) return SIMULATED;
    if (this.reported(value)) return SUPPORTED;
    return { kind: "unavailable", reason: System.whyNot(value) };
  }

  hint(control: Control): string | null {
    const value = valueOf(control);
    if (value === null || !this.reported(value)) return null;
    return System.privateApi(value);
  }

  allow(control: Control): void {
    if (control === "bluetooth") this.bluetooth = readBluetooth();
    if (control === "dnd") {
      System.askFocus();
      this.refreshFocus();
    }
  }

  paired(): readonly Device[] {
    const bt = this.bluetooth;
    if (bt === null || !bt.ok) return [];
    return bt.value.devices.map((device) => ({ name: device.name, connected: device.connected }));
  }

  read(): SystemState {
    const base = this.base.read();
    const r = this.now;
    const bt = this.bluetooth;
    return {
      ...base,
      battery: r.battery?.level ?? base.battery,
      charging: r.battery?.charging ?? base.charging,
      volume: r.volume?.level ?? base.volume,
      muted: r.volume?.muted ?? base.muted,
      brightness: r.brightness ?? base.brightness,
      wifi: r.wifi ?? base.wifi,
      lowPower: r.lowPower ?? base.lowPower,
      bluetooth: bt !== null && bt.ok ? bt.value.powered : base.bluetooth,
      dnd: this.focused ?? base.dnd,
    };
  }

  apply(op: Op): string | null {
    switch (op.kind) {
      case "volume": {
        const failed = this.write("volume", () => System.setVolume(op.level));
        if (failed !== null) return failed;
        if (op.level > 0 && this.now.volume?.muted) return this.write("volume", () => System.setMuted(false));
        return null;
      }
      case "muted":
        return this.write("volume", () => System.setMuted(op.on));
      case "brightness":
        return this.write("brightness", () => System.setBrightness(op.level));
      case "wifi":
        return this.write("wifi", () => System.setWifi(op.on));
      case "charging":
        return t("system.platform.charger");
      case "bluetooth":
      case "dnd":
        return t("system.platform.read_only");
    }
  }

  tick(): void {
    this.refresh();
  }

  private reported(value: SystemValue): boolean {
    const r = this.first;
    switch (value) {
      case "battery":
        return r.battery != null;
      case "volume":
        return r.volume != null;
      case "brightness":
        return r.brightness != null;
      case "wifi":
        return r.wifi != null;
      case "lowPower":
        return r.lowPower != null;
    }
  }

  private write(value: SystemValue, action: () => void): string | null {
    if (!this.reported(value)) return System.whyNot(value);
    let failure: string | null = null;
    try {
      action();
    } catch (error) {
      failure = describe(error);
    }
    this.refresh();
    return failure;
  }

  private refresh(): void {
    const next = System.read();
    const now = this.now;
    this.now = {
      battery: next.battery ?? now.battery,
      volume: next.volume ?? now.volume,
      brightness: next.brightness ?? now.brightness,
      wifi: next.wifi ?? now.wifi,
      lowPower: next.lowPower ?? now.lowPower,
    };
    const bt = this.bluetooth;
    if (bt !== null && bt.ok) {
      const fresh = readBluetooth();
      if (fresh.ok) this.bluetooth = fresh;
    }
    this.refreshFocus();
  }

  private refreshFocus(): void {
    this.focus = System.focusAccess();
    if (this.focus === "allowed") this.focused = System.focused() ?? this.focused;
  }
}

export function platformSource(): Platform | null {
  if (simulatedForProcess()) return null;
  const name = System.platform();
  return name === null ? null : new Platform(name);
}
