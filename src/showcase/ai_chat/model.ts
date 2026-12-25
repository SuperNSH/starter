export interface Model {
  id: string;
  stepMs: number;
}

export const MODELS: readonly Model[] = [
  { id: "swift", stepMs: 30 },
  { id: "sage", stepMs: 60 },
  { id: "atlas", stepMs: 90 },
];

export const THINKING_MS = 600;

export function modelOf(id: string | null | undefined): Model {
  return MODELS.find((m) => m.id === id) ?? MODELS[0];
}

export interface Reply {
  text: string;
  failsAfter: number | null;
}

const CODE: readonly [string, string] = [
  "## Reversing a string in Rust\n\nHere is a small, **safe** function. It walks `char`s, so multi-byte text stays intact:\n\n```rust\nfn reverse(input: &str) -> String {\n    input.chars().rev().collect()\n}\n```\n\n- `chars()` yields Unicode scalar values\n- `rev()` flips the iterator\n- `collect()` builds the new `String`",
  "## Summing even numbers\n\nAn iterator chain keeps it *declarative*:\n\n```rust\nfn sum_even(values: &[i64]) -> i64 {\n    values.iter().filter(|v| *v % 2 == 0).sum()\n}\n```\n\nIt allocates nothing and reads left to right.",
];

const PLAN: readonly [string, string] = [
  "### A weekend plan\n\n1. **Friday evening:** pack light and check the weather\n2. **Saturday:** a long walk in the morning, a museum after lunch\n3. **Sunday:** a slow breakfast, then home before dark\n\nKeep *one* slot free for whatever you find on the way.",
  "### Another take\n\n1. Pick **one** goal for the weekend\n2. Block the time for it first\n3. Leave the rest unplanned\n\nLess is more: a plan that fits is a plan you follow.",
];

const MARKDOWN: readonly [string, string] = [
  "# Markdown, rendered\n\nReplies can use **bold**, *italic* and `inline code`.\n\n## Lists\n\n- bullets for loose points\n- numbers for steps\n\n## Code\n\n```text\nfenced blocks keep    their spacing\n```",
  "## Formatting at a glance\n\n- **Bold** for the key term\n- *Italic* for a nuance\n- `code` for names you type\n\n1. Headings structure a long answer\n2. Lists split it into steps",
];

const GREETING: readonly [string, string] = [
  "Hello! I am a **simulated** assistant: my replies stream token by token on the app clock. Ask me for *code*, a *plan* or some *markdown*.",
  "Hi again. Everything I say is canned, chosen by keywords in your message, so it is the same on every run.",
];

const FAILING =
  "Let me look into that. First I will check the connection, then the service, and then";

const RECOVERED =
  "This time the connection held. A **failed** reply keeps what had arrived, says why it stopped, and offers *Try again*, which asks again.";

const FALLBACK: readonly [string, string] = [
  "I am a simulated model, so I only know a few topics. Try:\n\n- *Write a Rust function*\n- *Plan my weekend*\n- *Show me markdown*\n- *Trigger an error*",
  "Still simulated here. Each reply is picked by keywords in your message and streamed at the pace of the model you picked.",
];

function has(prompt: string, words: readonly string[]): boolean {
  return words.some((word) => prompt.includes(word));
}

export function replyFor(prompt: string, attempt: number): Reply {
  const lower = prompt.toLowerCase();
  const variant = (texts: readonly [string, string]): string => texts[attempt % 2];
  let text: string;
  if (has(lower, ["error", "fail", "break"])) {
    if (attempt === 0) return { text: FAILING, failsAfter: 12 };
    text = RECOVERED;
  } else if (has(lower, ["code", "rust", "function", "snippet"])) {
    text = variant(CODE);
  } else if (has(lower, ["plan", "steps", "weekend", "trip"])) {
    text = variant(PLAN);
  } else if (has(lower, ["markdown", "format"])) {
    text = variant(MARKDOWN);
  } else if (has(lower, ["hello", "hi ", "hey"]) || lower.trim() === "hi") {
    text = variant(GREETING);
  } else {
    text = variant(FALLBACK);
  }
  return { text, failsAfter: null };
}

export function tokensOf(text: string): string[] {
  const out: string[] = [];
  let start = 0;
  let inSpace = false;
  for (let at = 0; at < text.length; at++) {
    const c = text[at];
    if (c === "\n") {
      if (start < at) out.push(text.slice(start, at));
      out.push("\n");
      start = at + 1;
      inSpace = false;
    } else if (/\s/.test(c)) {
      inSpace = true;
    } else if (inSpace) {
      out.push(text.slice(start, at));
      start = at;
      inSpace = false;
    }
  }
  if (start < text.length) out.push(text.slice(start));
  return out;
}
