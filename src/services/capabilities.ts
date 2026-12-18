import type { TranslationKey } from "nsh/i18n";
import { declared } from "./manifest";

export const KNOWN_CAPABILITIES: readonly string[] = [
  "windows",
  "network",
  "webview",
  "statusBar",
  "clipboard",
  "picker",
  "share",
  "speech",
  "notifications",
  "audio",
  "mediaLibrary",
  "application",
  "homeDir",
  "openUrl",
  "process",
  "fs",
  "host",
];

export type CapabilityReason =
  | "diagnostics.capabilities.reason_not_granted"
  | "diagnostics.capabilities.reason_unknown"
  | "diagnostics.capabilities.reason_not_declared";

export interface Capability {
  readonly name: string;
  readonly declared: boolean;
  readonly supported: boolean;
  readonly enabled: boolean;
  readonly degraded: boolean;
  readonly reason: TranslationKey | null;
}

type Grants = Record<string, unknown>;

function list(value: unknown): readonly unknown[] {
  return Array.isArray(value) ? value : [];
}

function allowed(name: string, caps: Grants): boolean | null {
  switch (name) {
    case "windows":
      return "windows" in caps;
    case "network": {
      const network = (caps.network ?? {}) as Grants;
      return list(network.hosts).length + list(network.http).length + list(network.sockets).length > 0;
    }
    case "webview":
      return "webview" in caps;
    case "statusBar":
    case "clipboard":
    case "picker":
    case "share":
    case "speech":
    case "notifications":
    case "audio":
    case "application":
    case "homeDir":
      return Boolean(caps[name]);
    case "openUrl":
      return "openUrl" in caps;
    case "process": {
      const process = (caps.process ?? {}) as Grants;
      return list(process.execute).length > 0 || Boolean(process.exit);
    }
    case "host":
      return list(caps.host).length > 0;
    default:
      return null;
  }
}

function entry(name: string, known: boolean, caps: Grants): Capability {
  const isDeclared = Object.hasOwn(caps, name);
  const runtime = allowed(name, caps);
  const enabled = isDeclared && (runtime ?? true);
  const degraded = isDeclared && !enabled;
  const reason: TranslationKey | null = degraded
    ? "diagnostics.capabilities.reason_not_granted"
    : !known
      ? "diagnostics.capabilities.reason_unknown"
      : !isDeclared
        ? "diagnostics.capabilities.reason_not_declared"
        : null;
  return { name, declared: isDeclared, supported: known, enabled, degraded, reason };
}

export function declaredCapabilities(): Grants {
  return declared() as Grants;
}

export function isDeclared(name: string): boolean {
  return Object.hasOwn(declaredCapabilities(), name);
}

export function registry(): Capability[] {
  const caps = declaredCapabilities();
  const out: Capability[] = KNOWN_CAPABILITIES.map((name) => entry(name, true, caps));
  for (const name of Object.keys(caps)) {
    if (!KNOWN_CAPABILITIES.includes(name)) out.push(entry(name, false, caps));
  }
  return out;
}
