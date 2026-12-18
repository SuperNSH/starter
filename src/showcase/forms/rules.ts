import { t } from "nsh/i18n";

export const SERVER_LATENCY_MS = 800;
export const USERNAME_DEBOUNCE_MS = 400;
export const USERNAME_CHECK_LATENCY_MS = 300;
export const USERNAME_ANSWER_MS = USERNAME_DEBOUNCE_MS + USERNAME_CHECK_LATENCY_MS;
export const CODE_CHECK_LATENCY_MS = 500;
export const REFUSED_CODE = "000000";

const TAKEN_USERNAMES = ["ada", "admin", "grace", "lovelace"];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_CHARS = /^[0-9+()\-. ]*$/;

export type Message = string | undefined;

export function usernameTaken(name: string): boolean {
  return TAKEN_USERNAMES.includes(name.trim().toLowerCase());
}

export function emailError(value: string): Message {
  if (value === "") return t("forms.sign_up.email_required");
  return EMAIL.test(value) ? undefined : t("forms.sign_up.email_invalid");
}

export function passwordError(value: string): Message {
  if (value === "") return t("forms.sign_up.password_required");
  return [...value].length < 8 ? t("forms.sign_up.password_short") : undefined;
}

export function confirmError(value: string, password: string): Message {
  return value === password ? undefined : t("forms.sign_up.confirm_mismatch");
}

export function usernameError(value: string): Message {
  if (value === "") return t("forms.sign_up.username_required");
  return [...value].length < 3 ? t("forms.sign_up.username_short") : undefined;
}

export function phoneError(value: string): Message {
  if (value === "") return undefined;
  const digits = [...value].filter((c) => c >= "0" && c <= "9").length;
  return !PHONE_CHARS.test(value) || digits < 7 ? t("forms.sign_up.phone_invalid") : undefined;
}

export function referralError(value: string): Message {
  return /^[0-9]*$/.test(value) ? undefined : t("forms.sign_up.referral_digits");
}

export function budgetError(value: number | null): Message {
  return value !== null && (value < 0 || value > 10_000) ? t("forms.sign_up.budget_range") : undefined;
}

export function codeError(value: string): Message {
  if (value === "") return t("forms.sign_up.code_required");
  return /^[0-9]{6}$/.test(value) ? undefined : t("forms.sign_up.code_required");
}

export function docHasText(doc: unknown): boolean {
  return doc !== null && nodeHasText(doc);
}

function nodeHasText(node: unknown): boolean {
  if (typeof node !== "object" || node === null) return false;
  const found = node as { type?: unknown; text?: unknown; content?: unknown };
  if (found.type === "text") return typeof found.text === "string" && found.text.trim() !== "";
  return Array.isArray(found.content) && found.content.some(nodeHasText);
}
