export const PREVIEW_LINES = 8;

export function preview(text: string): string {
  let shown: string;
  try {
    shown = JSON.stringify(JSON.parse(text) as unknown, null, 2);
  } catch {
    shown = text;
  }
  const lines = shown.split("\n").slice(0, PREVIEW_LINES + 1);
  if (lines.length > PREVIEW_LINES) lines[PREVIEW_LINES] = "…";
  return lines.join("\n");
}
