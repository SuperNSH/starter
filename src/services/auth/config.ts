import shipped from "./providers.json";

import type { ProviderId } from "./token";

export interface ClientConfig {
  readonly clientId: string;
  readonly clientSecret: string | null;
  readonly scopes: readonly string[] | null;
  readonly redirectUri: string | null;
  readonly issuer: string | null;
  readonly name: string | null;
}

export interface SocialConfig {
  readonly google: ClientConfig | null;
  readonly github: ClientConfig | null;
  readonly oidc: ClientConfig | null;
}

const EMPTY: SocialConfig = { google: null, github: null, oidc: null };

function text(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function list(value: unknown): string[] | null {
  return Array.isArray(value) && value.every((item) => typeof item === "string") ? (value as string[]) : null;
}

export function parseClient(raw: unknown): ClientConfig | null {
  if (typeof raw !== "object" || raw === null) return null;
  const record = raw as Record<string, unknown>;
  const clientId = text(record.client_id) ?? "";
  return {
    clientId,
    clientSecret: text(record.client_secret),
    scopes: list(record.scopes),
    redirectUri: text(record.redirect_uri),
    issuer: text(record.issuer),
    name: text(record.name),
  };
}

export function parseConfig(raw: unknown): SocialConfig {
  const record = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    google: parseClient(record.google),
    github: parseClient(record.github),
    oidc: parseClient(record.oidc),
  };
}

export function client(config: SocialConfig, id: ProviderId): ClientConfig | null {
  const found = id === "google" ? config.google : id === "github" ? config.github : id === "oidc" ? config.oidc : null;
  if (!found || found.clientId.trim() === "") return null;
  if (id === "oidc" && found.issuer === null) return null;
  return found;
}

let processConfig: SocialConfig | null = null;
const file: SocialConfig = parseConfig(shipped);

export function useConfigForProcess(config: SocialConfig): void {
  processConfig = config;
}

export function get(): SocialConfig {
  return processConfig ?? file;
}
