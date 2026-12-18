import type { AudioChunk, RecordConfig } from "nsh-microphone";
import type { Live } from "starter-media";
import { recorder } from "../../services/microphone";

export type MicStatus =
  | { kind: "off" }
  | { kind: "asking" }
  | { kind: "recording" }
  | { kind: "unavailable"; why: string };

const CONFIG: RecordConfig = {
  sampleRate: 16000,
  channels: 1,
  bitRate: 0,
  encoder: "pcm16bits",
  output: { kind: "stream" },
};

function noop(): void {}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export class Mic {
  private ticket = 0;
  private recording = false;

  constructor(
    private readonly live: Live,
    private readonly report: (status: MicStatus) => void,
  ) {}

  start(): void {
    this.ticket += 1;
    const mine = this.ticket;
    this.report({ kind: "asking" });
    const sink = (chunk: AudioChunk): void => this.live.push(Array.from(chunk.data), chunk.sampleRate, chunk.channels);
    recorder()
      .start(CONFIG, sink)
      .then(
        () => {
          if (mine !== this.ticket) {
            recorder().cancel().catch(noop);
            return;
          }
          this.recording = true;
          this.report({ kind: "recording" });
        },
        (error: unknown) => {
          if (mine !== this.ticket) return;
          this.report({ kind: "unavailable", why: messageOf(error) });
        },
      );
  }

  cancel(): void {
    this.ticket += 1;
    if (!this.recording) return;
    this.recording = false;
    recorder().cancel().catch(noop);
  }
}
