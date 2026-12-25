import { signal } from "nsh";

export interface Todo {
  id: number;
  title: string;
}

export interface LabState {
  clockReads: number;
  polls: number;
  detailReads: number;
  details: Record<number, number>;
  slowDone: number;
  todos: Todo[];
  nextTodo: number;
}

export const labState = signal<LabState>({
  clockReads: 0,
  polls: 0,
  detailReads: 0,
  details: {},
  slowDone: 0,
  todos: [
    { id: 1, title: "Write the brief" },
    { id: 2, title: "Review the plots" },
  ],
  nextTodo: 3,
});

export const cacheTick = signal(0);
export const cancelledAt = signal<Record<string, number>>({});
