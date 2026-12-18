import { signal, untracked } from "nsh";

export type HotkeyStatus = "notRegistered" | "registered" | "refused";

export function statusText(status: HotkeyStatus): string {
  switch (status) {
    case "notRegistered":
      return "not registered";
    case "registered":
      return "registered";
    case "refused":
      return "refused";
  }
}

interface Hotkey {
  readonly keystroke: string;
  readonly status: HotkeyStatus;
}

const NONE: Hotkey = { keystroke: "", status: "notRegistered" };

const current = signal<Hotkey>(NONE);

export function setStatus(keystroke: string, status: HotkeyStatus): void {
  current.set({ keystroke, status });
}

export function status(): Readonly<Hotkey> {
  return current();
}
