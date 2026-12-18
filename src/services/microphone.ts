import { Recorder } from "nsh-microphone";
import { memoryBackend } from "nsh-microphone/memory";
import { rustBackend } from "nsh-microphone/rust";

let processRecorder: Recorder | null = null;

export function useRecorderForProcess(recorder: Recorder): void {
  processRecorder = recorder;
}

export function useMemoryRecorderForProcess(): void {
  useRecorderForProcess(new Recorder({ backend: memoryBackend() }));
}

export function recorder(): Recorder {
  if (!processRecorder) processRecorder = new Recorder({ backend: rustBackend() });
  return processRecorder;
}
