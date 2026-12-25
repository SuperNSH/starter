import { signal } from "nsh";
import type { Signal } from "nsh";
import { MODELS, THINKING_MS, modelOf, replyFor, tokensOf } from "./model";

export type Role = "user" | "assistant";
export type Status = "done" | "thinking" | "streaming" | "stopped" | "failed";

export interface Message {
  id: number;
  role: Role;
  text: string;
  atMs: number;
  status: Status;
  model: string;
  attempt: number;
}

export interface Conversation {
  id: number;
  title: string;
  messages: Message[];
}

export const UNTITLED = "New chat";

export interface Chat {
  conversations: Signal<Conversation[]>;
  current: Signal<number>;
  draft: Signal<string>;
  model: Signal<string | null>;
  busy: Signal<number | null>;
  nextId: number;
  run: number;
}

function wait(ms: number): Promise<void> {
  return new Promise((done) => setTimeout(() => done(), ms));
}

function nextId(chat: Chat): number {
  chat.nextId += 1;
  return chat.nextId - 1;
}

function message(id: number, role: Role, text: string, status: Status, attempt: number, model: string): Message {
  return { id, role, text, atMs: Date.now(), status, model, attempt };
}

export function createChat(): Chat {
  const chat: Chat = {
    conversations: signal<Conversation[]>([]),
    current: signal(0),
    draft: signal(""),
    model: signal<string | null>(MODELS[0].id),
    busy: signal<number | null>(null),
    nextId: 1,
    run: 0,
  };
  const welcome = nextId(chat);
  const earlier = nextId(chat);
  const hello = nextId(chat);
  const reply = nextId(chat);
  const first = MODELS[0].id;
  chat.conversations.set([
    { id: welcome, title: UNTITLED, messages: [] },
    {
      id: earlier,
      title: "Say hello",
      messages: [
        message(hello, "user", "Hello there", "done", 0, first),
        message(reply, "assistant", replyFor("hello", 0).text, "done", 0, first),
      ],
    },
  ]);
  chat.current.set(welcome);
  return chat;
}

export function messagesOf(chat: Chat): Message[] {
  const current = chat.current();
  return chat.conversations().find((c) => c.id === current)?.messages ?? [];
}

export function titleOf(chat: Chat): string {
  const current = chat.current();
  return chat.conversations().find((c) => c.id === current)?.title ?? "";
}

function editConversation(chat: Chat, conversation: number, f: (c: Conversation) => Conversation): void {
  chat.conversations.set(chat.conversations().map((c) => (c.id === conversation ? f(c) : c)));
}

function editMessage(chat: Chat, id: number, f: (m: Message) => Message): void {
  chat.conversations.set(
    chat.conversations().map((c) =>
      c.messages.some((m) => m.id === id) ? { ...c, messages: c.messages.map((m) => (m.id === id ? f(m) : m)) } : c,
    ),
  );
}

function placeholder(chat: Chat, attempt: number): Message {
  return message(nextId(chat), "assistant", "", "thinking", attempt, modelOf(chat.model()).id);
}

function finish(chat: Chat, id: number, status: Status): void {
  editMessage(chat, id, (m) => ({ ...m, status }));
  chat.busy.set(null);
}

function stream(chat: Chat, id: number, prompt: string, attempt: number): void {
  chat.busy.set(id);
  chat.run += 1;
  const run = chat.run;
  const live = (): boolean => chat.run === run;
  const step = modelOf(chat.model()).stepMs;
  const reply = replyFor(prompt, attempt);
  const pieces = tokensOf(reply.text);
  void (async () => {
    await wait(THINKING_MS);
    for (let at = 0; at < pieces.length; at++) {
      if (!live()) return;
      if (reply.failsAfter === at) {
        finish(chat, id, "failed");
        return;
      }
      const piece = pieces[at];
      editMessage(chat, id, (m) => ({ ...m, status: "streaming", text: m.text + piece }));
      await wait(step);
      if (!live()) return;
    }
    if (live()) finish(chat, id, "done");
  })();
}

export function ask(chat: Chat, prompt: string): void {
  if (chat.busy() !== null) return;
  const conversation = chat.current();
  const mine = message(nextId(chat), "user", prompt, "done", 0, MODELS[0].id);
  const reply = placeholder(chat, 0);
  editConversation(chat, conversation, (c) => ({
    ...c,
    title: c.messages.length === 0 ? titleFromPrompt(prompt) : c.title,
    messages: [...c.messages, mine, reply],
  }));
  stream(chat, reply.id, prompt, 0);
}

export function send(chat: Chat): void {
  const prompt = chat.draft().trim();
  if (prompt === "" || chat.busy() !== null) return;
  chat.draft.set("");
  ask(chat, prompt);
}

export function regenerate(chat: Chat): void {
  if (chat.busy() !== null) return;
  const messages = messagesOf(chat);
  const last = messages[messages.length - 1];
  if (!last || last.role !== "assistant") return;
  const prompt = [...messages].reverse().find((m) => m.role === "user");
  if (!prompt) return;
  const attempt = last.attempt + 1;
  const reply = placeholder(chat, attempt);
  editConversation(chat, chat.current(), (c) => ({
    ...c,
    messages: [...c.messages.filter((m) => m.id !== last.id), reply],
  }));
  stream(chat, reply.id, prompt.text, attempt);
}

export function stop(chat: Chat): void {
  chat.run += 1;
  const id = chat.busy();
  if (id !== null) {
    editMessage(chat, id, (m) => ({ ...m, status: "stopped" }));
    chat.busy.set(null);
  }
}

export function open(chat: Chat, id: number): void {
  if (chat.current() !== id) {
    stop(chat);
    chat.current.set(id);
  }
}

export function newConversation(chat: Chat): void {
  const empty = chat.conversations().find((c) => c.messages.length === 0);
  if (empty) {
    open(chat, empty.id);
    return;
  }
  const id = nextId(chat);
  chat.conversations.set([{ id, title: UNTITLED, messages: [] }, ...chat.conversations()]);
  open(chat, id);
}

export function rename(chat: Chat, title: string): void {
  const next = title.trim();
  if (next !== "") editConversation(chat, chat.current(), (c) => ({ ...c, title: next }));
}

export function untouched(chat: Chat): boolean {
  return chat.conversations().length === 1 && messagesOf(chat).length === 0 && titleOf(chat) === UNTITLED;
}

export function deleteCurrent(chat: Chat): void {
  stop(chat);
  const current = chat.current();
  chat.conversations.set(chat.conversations().filter((c) => c.id !== current));
  const next = chat.conversations()[0];
  if (next) chat.current.set(next.id);
  else newConversation(chat);
}

export function titleFromPrompt(prompt: string): string {
  const line = (prompt.split("\n")[0] ?? "").trim();
  const chars = Array.from(line);
  if (chars.length <= 32) return line;
  const cut = chars.slice(0, 32).join("");
  const space = cut.lastIndexOf(" ");
  const head = space >= 0 ? cut.slice(0, space) : cut;
  return `${head.trimEnd()}…`;
}

export function clockTime(atMs: number): string {
  const minutes = Math.floor(atMs / 60000);
  const hours = (((Math.floor(minutes / 60) % 24) + 24) % 24);
  const mins = ((minutes % 60) + 60) % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}
