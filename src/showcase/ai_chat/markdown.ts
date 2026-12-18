export interface Style {
  bold: boolean;
  italic: boolean;
  code: boolean;
}

export interface Span {
  text: string;
  style: Style;
}

export type Block =
  | { kind: "heading"; level: number; spans: Span[] }
  | { kind: "paragraph"; spans: Span[] }
  | { kind: "code"; lang: string; code: string; closed: boolean }
  | { kind: "bullets"; items: Span[][] }
  | { kind: "numbered"; start: number; items: Span[][] };

const PLAIN: Style = { bold: false, italic: false, code: false };

function linesOf(source: string): string[] {
  const lines = source.split(/\r?\n/);
  if (lines.length > 0 && lines[lines.length - 1] === "") lines.pop();
  return lines;
}

function heading(line: string): { level: number; rest: string } | null {
  const level = /^#*/.exec(line)?.[0].length ?? 0;
  if (level < 1 || level > 3) return null;
  const rest = line.slice(level);
  return rest.startsWith(" ") ? { level, rest: rest.slice(1) } : null;
}

function bullet(line: string): string | null {
  if (line.startsWith("- ")) return line.slice(2);
  if (line.startsWith("* ")) return line.slice(2);
  return null;
}

function numbered(line: string): { number: number; rest: string } | null {
  const digits = /^[0-9]*/.exec(line)?.[0].length ?? 0;
  if (digits === 0) return null;
  const rest = line.slice(digits);
  if (!rest.startsWith(". ")) return null;
  return { number: Number(line.slice(0, digits)), rest: rest.slice(2) };
}

export function parse(source: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = (): void => {
    if (paragraph.length > 0) {
      blocks.push({ kind: "paragraph", spans: inline(paragraph.join(" ")) });
      paragraph = [];
    }
  };
  const lines = linesOf(source);
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trimStart();
    const head = heading(trimmed);
    const item = bullet(trimmed);
    const number = numbered(trimmed);
    const last = blocks[blocks.length - 1];
    if (trimmed.startsWith("```")) {
      flush();
      const lang = trimmed.slice(3).trim();
      const code: string[] = [];
      let closed = false;
      for (i++; i < lines.length; i++) {
        if (lines[i].trimStart().startsWith("```")) {
          closed = true;
          break;
        }
        code.push(lines[i]);
      }
      blocks.push({ kind: "code", lang, code: code.join("\n"), closed });
    } else if (trimmed === "") {
      flush();
    } else if (head) {
      flush();
      blocks.push({ kind: "heading", level: head.level, spans: inline(head.rest) });
    } else if (item !== null) {
      flush();
      if (last?.kind === "bullets") last.items.push(inline(item));
      else blocks.push({ kind: "bullets", items: [inline(item)] });
    } else if (number) {
      flush();
      if (last?.kind === "numbered") last.items.push(inline(number.rest));
      else blocks.push({ kind: "numbered", start: number.number, items: [inline(number.rest)] });
    } else {
      paragraph.push(trimmed);
    }
  }
  flush();
  return blocks;
}

function marksItalic(chars: string[], at: number, open: boolean): boolean {
  const before = at > 0 ? chars[at - 1] : undefined;
  const after = chars[at + 1];
  if (open) return before !== undefined && !/\s/.test(before);
  return after !== undefined && !/\s/.test(after) && (before === undefined || !/[\p{L}\p{N}]/u.test(before));
}

export function inline(line: string): Span[] {
  const spans: Span[] = [];
  let style: Style = { ...PLAIN };
  let current = "";
  const chars = Array.from(line);
  const push = (): void => {
    if (current !== "") {
      spans.push({ text: current, style: { ...style } });
      current = "";
    }
  };
  let i = 0;
  while (i < chars.length) {
    const c = chars[i];
    const next = chars[i + 1];
    if (c === "`") {
      push();
      style = { ...style, code: !style.code };
      i += 1;
    } else if (style.code) {
      current += c;
      i += 1;
    } else if (c === "*" && next === "*") {
      push();
      style = { ...style, bold: !style.bold };
      i += 2;
    } else if ((c === "*" || c === "_") && marksItalic(chars, i, style.italic)) {
      push();
      style = { ...style, italic: !style.italic };
      i += 1;
    } else {
      current += c;
      i += 1;
    }
  }
  push();
  return spans;
}

export function plain(spans: Span[]): string {
  return spans.map((span) => span.text).join("");
}

export function preview(source: string): string {
  const first = parse(source)[0];
  if (!first) return "";
  if (first.kind === "heading" || first.kind === "paragraph") return plain(first.spans);
  if (first.kind === "code") return first.code;
  const item = first.items[0];
  return item ? plain(item) : "";
}
