import { Image, Video, batch, signal, View } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import photo from "../../../assets/canvas/photo.png";
import photoTiny from "../../../assets/canvas/photo-tiny.png";
import placeholder from "../../../assets/canvas/placeholder.png";
import clip from "../../../assets/canvas/loop.mp4";
import { Stage } from "../../ui/Layout";
import { Caption, Demo, ToolButton } from "./parts";

export function clock(seconds: number): string {
  const s = Math.max(0, Math.trunc(seconds));
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}

function Images(): JSX.Element {
  return (
    <View class="gap-3">
      <View class="gap-2">
        <Stage>
          <Image
            src={photo}
            placeholder={placeholder}
            fadeDuration={250}
            class="w-full"
            style={{ height: 110 }}
          />
        </Stage>
        <Caption testID="image-placeholder-note" text={() => t("canvas.media.placeholder_note")} />
      </View>
      <View class="flex-row gap-3">
        <View class="flex-1 gap-2">
          <Stage>
            <Image
              src={photoTiny}
              blurRadius={4}
              class="w-full"
              style={{ height: 76 }}
            />
          </Stage>
          <Caption testID="blur-up-tiny" text={() => t("canvas.media.blurred")} />
        </View>
        <View class="flex-1 gap-2">
          <Stage>
            <Image
              src={photo}
              class="w-full"
              style={{ height: 76 }}
            />
          </Stage>
          <Caption testID="blur-up-full" text={() => t("canvas.media.sharp")} />
        </View>
      </View>
    </View>
  );
}

function Player(): JSX.Element {
  const playing = signal(false);
  const time = signal(0);
  const duration = signal(0);
  const error = signal<string | null>(null);
  const loaded = (): boolean => duration() > 0 && error() === null;
  const readout = (): string => {
    return error() !== null ? t("canvas.media.unavailable") : clock(time()) + " / " + clock(duration());
  };
  return (
    <View class="gap-3">
      <Stage>
        <Video
          src={clip}
          paused={!playing()}
          muted
          repeat
          controls={false}
          testID="video"
          accessibilityLabel="Bundled clip"
          class="w-full"
          style={{ height: 120 }}
          onLoad={(e) => {
            batch(() => {
              duration.set(e.duration);
              error.set(null);
            });
          }}
          onProgress={(e) => {
            batch(() => {
              time.set(e.currentTime);
              duration.set(e.duration);
            });
          }}
          onError={() => error.set("failed")}
        />
      </Stage>
      <View class="flex-row items-center gap-2">
        <ToolButton
          testID="video-play"
          label={() => t(playing() ? "canvas.action.pause" : "canvas.action.play")}
          disabled={() => !loaded()}
          onPress={() => playing.set(!playing())}
        />
        <Caption testID="video-time" text={readout} />
      </View>
    </View>
  );
}

export function Media(): JSX.Element {
  return (
    <Demo title={t("canvas.media.title")}>
      <Images />
      <Player />
      <Caption testID="clip-note" text={() => t("canvas.media.clip_note")} />
    </Demo>
  );
}
