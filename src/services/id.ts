import { nowMs } from "./time";

let counter = 1;

export function nextId(): number {
  const id = counter;
  counter += 1;
  return id;
}

export function newId(prefix: string): string {
  return `${prefix}-${Math.floor(nowMs())}-${nextId()}`;
}
