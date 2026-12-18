export function emailError(value: string): string | null {
  const trimmed = value.trim();
  if (trimmed === "") return "Enter an email address";
  const at = trimmed.indexOf("@");
  if (at < 0) return "An email address needs one @";
  const local = trimmed.slice(0, at);
  const domain = trimmed.slice(at + 1);
  if (local === "" || !domain.includes(".") || domain.includes(" ") || domain.endsWith(".")) {
    return "That does not look like an email address";
  }
  return null;
}

export function passwordError(value: string): string | null {
  return value.length < 8 ? "Use at least 8 characters" : null;
}

export function passwordConfirmError(password: string, confirm: string): string | null {
  return password !== confirm ? "Passwords do not match" : null;
}

export function phoneError(value: string): string | null {
  const digits = [...value].filter((ch) => ch >= "0" && ch <= "9").length;
  return digits < 7 ? "Enter at least 7 digits" : null;
}

export function requiredError(value: string): string | null {
  return value.trim() === "" ? "This field is required" : null;
}

export function passwordStrength(value: string): number {
  const chars = [...value];
  let score = 0;
  if (value.length >= 8) score += 1;
  if (chars.some((ch) => /\p{Ll}/u.test(ch))) score += 1;
  if (chars.some((ch) => /\p{Lu}/u.test(ch))) score += 1;
  if (chars.some((ch) => /[0-9]/.test(ch) || !/\p{L}|\p{N}/u.test(ch))) score += 1;
  return score;
}
