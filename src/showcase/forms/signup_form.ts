import { createForm } from "nsh-form";
import { signal, type Accessor, type Signal } from "nsh";
import { sleep } from "../../services/time";
import { EMPTY_SIGNUP, clearDraft, type SignUpValues } from "./draft";
import { REFUSED_CODE, SERVER_LATENCY_MS, usernameTaken } from "./rules";

export interface SignUpOutcome {
  created: Signal<string | null>;
  refused: Signal<boolean>;
  lost: Signal<string | null>;
}

export function createOutcome(): SignUpOutcome {
  return { created: signal<string | null>(null), refused: signal(false), lost: signal<string | null>(null) };
}

export function createSignUpForm(outcome: SignUpOutcome) {
  return createForm(() => ({
    defaultValues: EMPTY_SIGNUP as SignUpValues,
    onSubmit: async ({ value }) => {
      outcome.refused.set(false);
      outcome.lost.set(null);
      await sleep(SERVER_LATENCY_MS);
      if (value.verificationCode === REFUSED_CODE) {
        outcome.refused.set(true);
        return;
      }
      if (usernameTaken(value.username)) {
        outcome.lost.set(value.username);
        return;
      }
      outcome.created.set(value.email);
      await clearDraft();
    },
  }));
}

export type SignUpForm = ReturnType<typeof createSignUpForm>;

export interface Answer {
  name: string;
  taken: boolean;
}

export interface FocusNode {
  focus(): void;
  measure(): Promise<{ pagePosition: { x: number; y: number } } | null>;
}

export interface SignUpContext {
  form: SignUpForm;
  refs: Map<string, FocusNode>;
  attempts: Accessor<number>;
  answer: Signal<Answer | null>;
  outcome: SignUpOutcome;
}

/** Errors wait for the first submit, then follow edits. */
export function shownError(errors: readonly unknown[] | undefined, attempts: number): string | undefined {
  if (attempts === 0) return undefined;
  const found = errors?.find((item) => item !== undefined && item !== null && item !== "");
  return found === undefined ? undefined : String(found);
}


/** Keeps the props' own ref (nsh-form's focus registry) and adds one more. */
export function withRef<P extends { ref?: (node: FocusNode | null) => void }>(props: P, onNode: (node: FocusNode | null) => void): P {
  const copy = Object.defineProperties({}, Object.getOwnPropertyDescriptors(props)) as P;
  const own = props.ref;
  Object.defineProperty(copy, "ref", {
    enumerable: true,
    value: (node: FocusNode | null) => {
      own?.(node);
      onNode(node);
    },
  });
  return copy;
}

export function link(refs: Map<string, FocusNode>, key: string, node: FocusNode | null): void {
  if (node) refs.set(key, node);
  else refs.delete(key);
}
