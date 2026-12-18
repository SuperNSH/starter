export function thousands(n: number): string {
  const digits = String(Math.trunc(n));
  let out = "";
  for (let at = 0; at < digits.length; at++) {
    if (at > 0 && (digits.length - at) % 3 === 0) out += ",";
    out += digits[at];
  }
  return out;
}

export function money(dollars: number): string {
  return `$${thousands(Math.max(0, Math.round(dollars)))}`;
}

export function cents(amount: number): string {
  return `$${thousands(Math.trunc(amount / 100))}.${String(amount % 100).padStart(2, "0")}`;
}

export function niceCeiling(value: number): number {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  return [1, 2, 5, 10].map((step) => step * power).find((top) => top >= value) ?? 10 * power;
}

export function fixedHalfEven(value: number, digits: number): string {
  const scale = 10 ** digits;
  const scaled = Math.abs(value) * scale;
  if (!Number.isInteger(scaled) && Number.isInteger(scaled * 2)) {
    const down = Math.floor(scaled);
    const kept = down % 2 === 0 ? down : down + 1;
    return `${value < 0 ? "-" : ""}${(kept / scale).toFixed(digits)}`;
  }
  return value.toFixed(digits);
}

function signed(delta: number, unit: string): string {
  const digits = fixedHalfEven(Math.abs(delta), 1);
  const sign = delta < 0 && digits !== "0.0" ? "−" : "+";
  return `${sign}${digits}${unit}`;
}

export function deltaLabel(delta: number): string {
  return signed(delta, "%");
}

export function pointsLabel(delta: number): string {
  return signed(delta, " pp");
}
