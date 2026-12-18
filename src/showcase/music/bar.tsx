import { Canvas, Text, View, signal, token } from "nsh";
import type { JSX } from "nsh";
import { Slider } from "nsh/base";
import { t } from "nsh/i18n";
import { appLocale } from "../../store/locale";
import { paintCover } from "./covers";
import { contextLabel, GlyphButton, HEART, HEART_FILLED, MUTED, NEXT, PlayButton, PREV, REPEAT, REPEAT_ONE, SHUFFLE, Status, VOLUME } from "./parts";
import { albumOf, artistOf, formatTime, titleOf } from "./model";
import { nextRepeat, repeatName } from "./player";
import type { MusicState } from "./state";

const VOLUME_MIN_WIDTH = 600;

export function NowPlayingBar(props: { music: MusicState }): JSX.Element {
  const m = props.music;
  const width = signal(0);
  let unmuted = 0.8;
  const current = (): number | null => m.player().current();
  const liked = (): boolean => {
    const track = current();
    return track !== null && m.player().liked.has(track);
  };
  const titleLine = (): string => {
    appLocale();
    const track = current();
    return track === null ? t("music.nothing_playing") : titleOf(track);
  };
  const subtitle = (): string => {
    appLocale();
    const track = current();
    if (track === null) return t("music.pick_album");
    return artistOf(track) + " · " + contextLabel(m.player().contextName);
  };
  return (
    <View
      testID="music-bar"
      class="flex-col gap-1 px-4 py-2 border-t border-border bg-card"
      onLayout={(event) => width.set(event.bounds.size.width)}
    >
      <View class="flex-row flex-wrap items-center gap-4">
        <View class="flex-row items-center gap-3" style={{ flexGrow: 1, flexBasis: 220, minWidth: 0 }}>
          <Canvas style={{ width: 44, height: 44, borderRadius: 4 }} draw={(cx, size) => paintCover(cx, size.width, albumOf(current() ?? 0))} />
          <View class="flex-1" style={{ minWidth: 0 }}>
            <Text class="text-sm font-medium" style={{ numberOfLines: 1, color: token("foreground") }}>
              {titleLine()}
            </Text>
            <Text class="text-xs text-muted-foreground" style={{ numberOfLines: 1 }}>
              {subtitle()}
            </Text>
          </View>
          {current() !== null ? (
            <GlyphButton
              glyph={() => (liked() ? HEART_FILLED : HEART)}
              name={() => (liked() ? "Unlike" : "Like")}
              active={liked}
              onPress={() => {
                const track = current();
                if (track !== null) m.act((player) => player.toggleLike(track));
              }}
            />
          ) : null}
        </View>
        <View class="flex-row items-center gap-1">
          <GlyphButton
            glyph={() => SHUFFLE}
            name={() => (m.player().shuffle ? "Shuffle on" : "Shuffle off")}
            active={() => m.player().shuffle}
            onPress={() => m.act((player) => player.setShuffle(!player.shuffle))}
          />
          <GlyphButton glyph={() => PREV} name={() => "Previous"} onPress={() => m.act((player) => player.previous())} />
          <PlayButton playing={() => m.player().playing()} onPress={() => m.act((player) => player.toggle())} />
          <GlyphButton glyph={() => NEXT} name={() => "Next"} onPress={() => m.act((player) => player.next())} />
          <GlyphButton
            glyph={() => (m.player().repeat === "one" ? REPEAT_ONE : REPEAT)}
            name={() => repeatName(m.player().repeat)}
            active={() => m.player().repeat !== "off"}
            onPress={() => m.act((player) => player.cycleRepeat())}
          />
        </View>
        {width() >= VOLUME_MIN_WIDTH ? (
          <View class="flex-row items-center gap-1" style={{ width: 200 }}>
            <GlyphButton
              glyph={() => (m.player().volume === 0 ? MUTED : VOLUME)}
              name={() => (m.player().volume === 0 ? "Unmute" : "Mute")}
              onPress={() => {
                const now = m.player().volume;
                if (now > 0) {
                  unmuted = now;
                  m.act((player) => player.setVolume(0));
                } else {
                  m.act((player) => player.setVolume(unmuted));
                }
              }}
            />
            <Slider
              accessibilityLabel="Volume"
              value={Math.round(m.player().volume * 100)}
              min={0}
              max={100}
              step={1}
              onChange={(event) => {
                const value = typeof event.value === "number" ? event.value : event.value[0];
                m.act((player) => player.setVolume(value / 100));
              }}
              class="flex-1 rounded-full"
              style={{ minWidth: 80 }}
              trackClass="h-6 justify-center"
              indicatorClass="h-1 rounded-full bg-muted"
              rangeClass="rounded-full bg-primary"
              thumbClass="size-3.5 rounded-full bg-background border-2 border-primary shadow-sm"
            />
            <Status testID="music-volume" content={() => String(Math.round(m.player().volume * 100)) + "%"} />
          </View>
        ) : null}
      </View>
      <View class="flex-row items-center gap-2">
        <View testID="music-elapsed" style={{ width: 44 }}>
          <Text class="text-xs tabular-nums text-muted-foreground">{formatTime(m.player().positionMs)}</Text>
        </View>
        <Slider
          accessibilityLabel="Seek"
          value={Math.floor(m.player().positionMs / 1000)}
          min={0}
          max={Math.max(Math.floor(m.player().durationMs() / 1000), 1)}
          step={1}
          onChange={(event) => {
            const secs = typeof event.value === "number" ? event.value : event.value[0];
            m.act((player) => player.seek(Math.floor(secs) * 1000));
          }}
          class="flex-1 rounded-full"
          style={{ minWidth: 80 }}
          trackClass="h-6 justify-center"
          indicatorClass="h-1 rounded-full bg-muted"
          rangeClass="rounded-full bg-primary"
          thumbClass="size-3.5 rounded-full bg-background border-2 border-primary shadow-sm"
        />
        <View testID="music-remaining" style={{ width: 44 }}>
          <Text class="text-xs tabular-nums text-muted-foreground">
            {"-" + formatTime(Math.max(m.player().durationMs() - m.player().positionMs, 0))}
          </Text>
        </View>
      </View>
    </View>
  );
}
