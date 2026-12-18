import { appInfo } from "nsh";
import manifest from "../../nsh.json";

export interface ManifestInfo {
  readonly name: string;
  readonly id: string;
  readonly version: string;
}

interface Manifest {
  name?: string;
  id?: string;
  version?: string;
  build?: number;
  capabilities?: Record<string, unknown>;
  updater?: Record<string, unknown>;
}

const MANIFEST = manifest as unknown as Manifest;

export function info(): ManifestInfo {
  const built = appInfo();
  return {
    name: built.name ?? MANIFEST.name ?? "?",
    id: built.id ?? MANIFEST.id ?? "?",
    version: built.version ?? MANIFEST.version ?? "?",
  };
}

export function declared(): Readonly<Record<string, unknown>> {
  return MANIFEST.capabilities ?? {};
}

export function updaterFeed(): Readonly<Record<string, unknown>> | null {
  const feed = MANIFEST.updater;
  return feed && typeof feed === "object" ? feed : null;
}
