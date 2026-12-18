import { platform } from "nsh";
import { t } from "nsh/i18n";
import { isDeclared } from "../capabilities";
import { client, get as configuration } from "./config";
import type { ProviderId } from "./token";

export type Availability = "ready" | "notConfigured" | "notGranted" | "noCallback";

export function availability(id: ProviderId): Availability {
  if (client(configuration(), id) === null) return "notConfigured";
  if (platform.os === "web") return "noCallback";
  if (!isDeclared("openUrl")) return "notGranted";
  return "ready";
}

export function reasonText(state: Availability): string | null {
  switch (state) {
    case "ready":
      return null;
    case "notConfigured":
      return t("sign_in.provider.not_configured");
    case "notGranted":
      return t("sign_in.provider.not_granted");
    case "noCallback":
      return t("sign_in.provider.no_callback");
  }
}

function hostOf(issuer: string | null | undefined): string | null {
  if (!issuer) return null;
  try {
    return new URL(issuer).hostname || null;
  } catch {
    return null;
  }
}

export function label(id: ProviderId): string {
  const found = client(configuration(), id);
  const name = found?.name ?? hostOf(found?.issuer);
  if (id === "oidc" && name) return name;
  if (id === "google") return "Google";
  if (id === "github") return "GitHub";
  return "OpenID Connect";
}

export function providerName(id: ProviderId): string {
  return id === "email" ? t("sign_in.provider.email") : label(id);
}

export function storeText(name: string): string {
  switch (name) {
    case "keychain":
      return t("settings.account.store.keychain");
    case "keystore":
      return t("settings.account.store.keystore");
    case "browser":
      return t("settings.account.store.browser");
    case "credential_manager":
      return t("settings.account.store.credential_manager");
    case "secret_service":
      return t("settings.account.store.secret_service");
    case "memory":
      return t("settings.account.store.memory");
    default:
      return t("settings.account.store.none");
  }
}
