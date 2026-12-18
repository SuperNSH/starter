import { type AppError, asAppError } from "./error";
import { client, get, send } from "./http";
import { elapsedMs, nowMs } from "./time";

export async function probe(url: string): Promise<number> {
  const started = nowMs();
  try {
    await send(client(), get(url));
  } catch (error) {
    throw asAppError(error);
  }
  return elapsedMs(started);
}
