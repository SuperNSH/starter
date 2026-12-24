import { Image, Text, View, signal, token } from "nsh";
import type { JSX } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { t } from "nsh/i18n";
import { appLocale, text } from "../../store/locale";
import { Button, focusRing } from "../../ui/Button";
import { SOLID_RADIUS } from "../../ui/GlassButton";
import { svgUri } from "../../ui/Icons";
import { CLOSE, Cover, DOWN, EmptyLine, GRIP, GlyphButton, Panel, Status, UP } from "./parts";
import { albumOf, artistOf, formatTime, titleOf, totalMinutes, trackOf } from "./model";
import type { Entry, MusicState } from "./state";
import * as design from "../../ui/Design";

const ROW = 56;

export function PlaylistPanel(props: { music: MusicState }): JSX.Element {
  const m = props.music;
  const summary = (): string => {
    appLocale();
    const tracks = m.playlist().map((entry) => entry.track);
    return t("music.tracks_total", { n: tracks.length, total: totalMinutes(tracks) });
  };
  const empty = (): boolean => m.playlist().length === 0;
  const playAll = text("music.play_all");
  return (
    <Panel title={text("music.playlist")}>
      <View class="flex-col gap-2">
        <View class="flex-row items-center justify-between px-2 pt-1">
          <Status testID="music-playlist-summary" content={summary} />
          <Button variant="secondary" size="small" name="Play playlist" disabled={empty()} onPress={() => m.playPlaylist(0)}>
            {playAll()}
          </Button>
        </View>
        {empty() ? <EmptyLine content={text("music.playlist_empty")} /> : null}
        <View testID="music-playlist" class="flex-col gap-1">
          {m.playlist().map((entry) => (
            <PlaylistRow music={m} entry={entry} count={() => m.playlist().length} index={() => m.playlist().indexOf(entry)} />
          ))}
        </View>
      </View>
    </Panel>
  );
}

function PlaylistRow(props: { music: MusicState; entry: Entry; index: () => number; count: () => number }): JSX.Element {
  const track = trackOf(props.entry.track);
  if (track === undefined) return <View />;
  const named = (what: string): string => what + " " + track.title;
  const dragging = signal(false);
  const isCurrent = (): boolean => props.music.current() === props.entry.track;
  return (
    <View class="flex-row items-center gap-1 rounded-md bg-card" style={{ height: ROW - 4, paddingHorizontal: 4 }}>
      <View
        testID={"music-grip-" + props.entry.id}
        accessibilityLabel={named("Reorder")}
        style={{ width: 32, height: 32, alignItems: "center", justifyContent: "center" }}
        onPanStart={() => dragging.set(true)}
        onPanEnd={(event) => {
          dragging.set(false);
          const steps = Math.round(event.translation.y / ROW);
          if (steps !== 0 && !event.cancelled) props.music.moveEntry(props.entry.id, steps);
        }}
      >
        <Image src={svgUri(GRIP)} style={{ width: design.demo.icon.row, height: design.demo.icon.row, tintColor: token("muted-foreground") }} />
      </View>
      <BaseButton
        accessibilityLabel={named("Play")}
        onPress={() => props.music.playPlaylist(props.index())}
        style={{ flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 4, borderRadius: SOLID_RADIUS }}
        hoverStyle={{ backgroundColor: token("accent") }}
        activeStyle={{ opacity: design.opacity.press }}
        focusVisibleStyle={focusRing()}
      >
        <Cover album={albumOf(track.id)} size={() => 36} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text class="text-sm" style={{ numberOfLines: 1, color: isCurrent() ? token("primary") : token("foreground") }}>
            {titleOf(track.id)}
          </Text>
          <Text class="text-xs text-muted-foreground" style={{ numberOfLines: 1 }}>
            {artistOf(track.id) + " · " + formatTime(track.durationMs)}
          </Text>
        </View>
      </BaseButton>
      <GlyphButton glyph={() => UP} name={() => named("Move up")} disabled={() => props.index() === 0} onPress={() => props.music.moveEntry(props.entry.id, -1)} />
      <GlyphButton
        glyph={() => DOWN}
        name={() => named("Move down")}
        disabled={() => props.index() + 1 === props.count()}
        onPress={() => props.music.moveEntry(props.entry.id, 1)}
      />
      <GlyphButton glyph={() => CLOSE} name={() => named("Remove")} onPress={() => props.music.removeFromPlaylist(props.entry.id)} />
    </View>
  );
}
