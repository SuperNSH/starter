import { labState } from "./state";
import type { Todo } from "./state";

export const LATENCY_MS = 300;
export const SLOW_MS = 3000;
export const PAGES = 5;
export const FEED_PAGES = 4;
export const PER_PAGE = 5;

export const USERS = [
  { id: 1, name: "Ada" },
  { id: 2, name: "Linus" },
  { id: 3, name: "Grace" },
];

export function items(label: string, page: number, perPage = PER_PAGE): string[] {
  return Array.from({ length: perPage }, (_, i) => `${label} ${(page - 1) * perPage + i + 1}`);
}

export function price(n: number): number {
  const wobble = ((n * 7919) % 200) / 10 - 10;
  return Math.round((100 + wobble) * 100) / 100;
}

export function projectsOf(user: number): string[] {
  const name = USERS.find((candidate) => candidate.id === user)?.name ?? "Nobody";
  return ["Atlas", "Beacon", "Compass"].map((project) => `${name}'s ${project}`);
}

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new Error("cancelled"));
    });
  });
}

export async function readClock(): Promise<number> {
  await wait(LATENCY_MS);
  labState.update((s) => ({ ...s, clockReads: s.clockReads + 1 }));
  return labState().clockReads;
}

export async function readPoll(): Promise<number> {
  await wait(LATENCY_MS);
  labState.update((s) => ({ ...s, polls: s.polls + 1 }));
  return labState().polls;
}

export async function readProjects(user: number): Promise<string[]> {
  await wait(LATENCY_MS);
  return projectsOf(user);
}

export async function readPage(page: number): Promise<string[]> {
  await wait(LATENCY_MS);
  return items("Row", page);
}

export async function readFeedPage(page: number): Promise<string[]> {
  await wait(LATENCY_MS);
  return items("Entry", page + 1);
}

export async function readTodos(): Promise<Todo[]> {
  await wait(LATENCY_MS);
  return [...labState().todos];
}

export async function addTodo(title: string, refuse: boolean): Promise<Todo> {
  await wait(LATENCY_MS);
  if (refuse) throw new Error(`the server refused “${title}”`);
  const todo: Todo = { id: labState().nextTodo, title };
  labState.update((s) => ({ ...s, todos: [...s.todos, todo], nextTodo: s.nextTodo + 1 }));
  return todo;
}

export async function readDetail(id: number): Promise<{ id: number; title: string; read: number }> {
  await wait(LATENCY_MS);
  let read = 0;
  labState.update((s) => {
    read = (s.details[id] ?? 0) + 1;
    return { ...s, detailReads: s.detailReads + 1, details: { ...s.details, [id]: read } };
  });
  return { id, title: `Item ${id}`, read };
}

export async function readSlow(signal?: AbortSignal): Promise<string> {
  await wait(SLOW_MS, signal);
  labState.update((s) => ({ ...s, slowDone: s.slowDone + 1 }));
  return `Report #${labState().slowDone}`;
}

