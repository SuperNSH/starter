import { signal, type Accessor } from "nsh";
import { Speech, type SpeechErrorCode, type SpeechOptions, type SpeechResult } from "nsh-extra";

export interface SpeechState {
  readonly started: boolean;
  readonly text: string;
  readonly final: boolean;
  readonly ended: boolean;
  readonly error: SpeechErrorCode | null;
}

const IDLE: SpeechState = { started: false, text: "", final: false, ended: false, error: null };

export interface Listening {
  readonly state: Accessor<SpeechState>;
  stop(): void;
}

export function available(): Promise<boolean> {
  return Speech.available();
}

export function listen(options?: SpeechOptions | null): Listening {
  const state = signal<SpeechState>(IDLE);
  const session = Speech.start(options);
  const stops = [
    session.on("start", () => state.set({ ...IDLE, started: true })),
    session.on("result", (result: SpeechResult) =>
      state.set({ started: true, text: result.text, final: result.isFinal, ended: false, error: null }),
    ),
    session.on("end", (end) =>
      state.set({
        started: true,
        text: end.text,
        final: true,
        ended: true,
        error: end.error ?? null,
      }),
    ),
  ];
  return {
    state,
    stop() {
      for (const stop of stops) stop();
    },
  };
}
