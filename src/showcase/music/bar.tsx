import { View, signal } from "nsh";
import type { JSX, Signal } from "nsh";
import { t } from "nsh/i18n";
import { appLocale } from "../../store/locale";
import { contextLabel, Cover, GlyphButton, HEART, HEART_FILLED, MUTED, NEXT, PlayButton, PREV, REPEAT, REPEAT_ONE, SHUFFLE, Status, VOLUME } from "./parts";
import { albumOf, artistOf, formatTime, titleOf } from "./model";
import { repeatName } from "./player";
import type { MusicState } from "./state";
import * as design from "../../ui/Design";
import { SliderControl } from "../../ui/Slider";
import { Caption, RowLabel } from "../../ui/Text";

const VOLUME_MIN_WIDTH = 600;

export function NowPlayingBar(props: { music: MusicState }): JSX.Element {
  const m = props.music;
  const width = signal(0);
  let unmuted = 0.8;
  const current = (): number | null => m.player().current();
  const nothing = (): boolean => current() === null;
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
  const volume = bound(
    () => Math.round(m.player().volume * 100),
    (value) => m.act((player) => player.setVolume(value / 100)),
  );
  const seek = bound(
    () => Math.floor(m.player().positionMs / 1000),
    (secs) => m.act((player) => player.seek(Math.floor(secs) * 1000)),
  );
  return (
    <View
      testID="music-bar"
      class="flex-col gap-1 py-2"
      style={{ paddingHorizontal: design.sized(design.space.page) }}
      onLayout={(event) => width.set(event.bounds.size.width)}
    >
      <View class="flex-row flex-wrap items-center gap-4">
        <View class="flex-row items-center gap-3" style={{ flexGrow: 1, flexBasis: 160, minWidth: 0 }}>
          <Cover album={albumOf(current() ?? 0)} size={() => 44} />
          <View class="flex-1" style={{ minWidth: 0 }}>
            <RowLabel numberOfLines={1}>{titleLine()}</RowLabel>
            <Caption numberOfLines={1}>{subtitle()}</Caption>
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
          <GlyphButton glyph={() => PREV} name={() => "Previous"} disabled={nothing} onPress={() => m.act((player) => player.previous())} />
          <PlayButton playing={() => m.player().playing()} disabled={() => !m.canPlay()} onPress={() => m.playOrPause()} />
          <GlyphButton glyph={() => NEXT} name={() => "Next"} disabled={nothing} onPress={() => m.act((player) => player.next())} />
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
            <View class="flex-1" style={{ minWidth: design.layout.panelMin }}>
              <SliderControl name="Volume" value={volume} min={0} max={100} />
            </View>
            <View style={{ width: design.showcase.timeColumn }}>
              <Status testID="music-volume" content={() => String(Math.round(m.player().volume * 100)) + "%"} />
            </View>
          </View>
        ) : null}
      </View>
      <View class="flex-row items-center gap-2">
        <View testID="music-elapsed" style={{ width: design.showcase.timeColumn }}>
          <Caption class="tabular-nums">{formatTime(m.player().positionMs)}</Caption>
        </View>
        <View class="flex-1" style={{ minWidth: design.layout.panelMin }}>
          <SliderControl style={{ maxWidth: "100%" }} name="Seek" value={seek} min={0} max={Math.max(Math.floor(m.player().durationMs() / 1000), 1)} disabled={nothing()} />
        </View>
        <View testID="music-remaining" style={{ width: design.showcase.timeColumn }}>
          <Caption class="tabular-nums">{"-" + formatTime(Math.max(m.player().durationMs() - m.player().positionMs, 0))}</Caption>
        </View>
      </View>
    </View>
  );
}

function bound(get: () => number, set: (value: number) => void): Signal<number> {
  return Object.assign((): number => get(), { set, update: (fn: (value: number) => number) => set(fn(get())) });
}
