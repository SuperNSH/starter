import { readFile } from "fs/promises";

export const STATE_PATH = "packages/remote-screen/.nsh/delivery/state.json";

export interface PackageFacts {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly build: number;
  readonly sha256: string;
  readonly bytes: number;
  readonly path: string;
}

export interface SignatureFacts {
  readonly release_key_id: string;
  readonly root_key_id: string;
  readonly certified_apps: string;
  readonly cert_days: number;
  readonly min_runtime: string;
}

export interface RevocationFacts {
  readonly sequence: number;
  readonly package_revoked: boolean;
  readonly verify_error: string;
}

export interface DeliveryState {
  readonly package: PackageFacts;
  readonly signature: SignatureFacts;
  readonly revocation: RevocationFacts;
}

export async function readDeliveryState(): Promise<DeliveryState | null> {
  try {
    const raw = await readFile(STATE_PATH, "utf8");
    return JSON.parse(raw) as DeliveryState;
  } catch {
    return null;
  }
}

export function shortSha(sha: string): string {
  if (sha.length <= 18) return sha;
  return sha.slice(0, 12) + "…" + sha.slice(-6);
}
