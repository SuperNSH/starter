import { AudioPlayer, Storage, host } from "nsh";
import { setPlayerFactory } from "../src/showcase/music/state";

export function installPlayers(): void {
  const mode = host.params.player;
  if (mode !== "fail" && mode !== "silent") return;
  const reason = mode === "fail" ? "decode" : "no audio device";
  const calls: string[] = [];
  const record = (entry: string): void => {
    calls.push(entry);
    void Storage.setItem("music.test.player-calls", JSON.stringify(calls));
  };
  setPlayerFactory(
    (src) => {
      record("create " + src);
      return {
        on: () => () => undefined,
        play: () => {
          record("play");
          return {
            catch: (handle: (error: Error) => unknown) => {
              record("caught");
              return Promise.resolve(handle(new Error(reason)));
            },
          } as unknown as Promise<void>;
        },
        pause: () => record("pause"),
        seek: () => undefined,
        dispose: () => record("dispose"),
        volume: 1,
        rate: 1,
      } as unknown as AudioPlayer;
    },
  );
}
