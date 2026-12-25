import { Image, LayoutAnimation, View, createAnimatedValue, signal, token } from "nsh";
import type { JSX, ViewStyle } from "nsh";
import { t } from "nsh/i18n";
import { appLocale, text } from "../../store/locale";
import { Button } from "../../ui/Button";
import { svgUri } from "../../ui/Icons";
import { focusRing, rowSelectedWash } from "../../ui/State";
import { EmptyState } from "../../ui/States";
import { classes } from "../../ui/Style";
import { Body, Caption } from "../../ui/Text";
import { CLOSE, Cover, DOWN, GRIP, GlyphButton, Panel, Status, UP } from "./parts";
import { albumOf, artistOf, formatTime, titleOf, totalMinutes, trackOf } from "./model";
import type { Entry, MusicState } from "./state";
import * as design from "../../ui/Design";

const HEIGHT = design.height.rowTall;
const ROW = HEIGHT + design.space.xs;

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
        {empty() ? <EmptyState title={t("music.playlist_empty")} /> : null}
        <View testID="music-playlist" class="flex-col gap-1">
          <Each of={m.playlist()} key={(entry) => entry.id}>
            {(entry, index) => <PlaylistRow music={m} entry={entry()} count={() => m.playlist().length} index={index} />}
          </Each>
        </View>
      </View>
    </Panel>
  );
}

function lifted(): ViewStyle {
  return { backgroundColor: token("card"), borderColor: token("primary"), zIndex: 1 };
}

function PlaylistRow(props: { music: MusicState; entry: Entry; index: () => number; count: () => number }): JSX.Element {
  const track = trackOf(props.entry.track);
  if (track === undefined) return <View />;
  const named = (what: string): string => what + " " + track.title;
  const dragging = signal(false);
  const y = createAnimatedValue(0);
  const isCurrent = (): boolean => props.music.current() === props.entry.track;
  return (
    <View
      class={classes("flex-row items-center gap-1 rounded-(--radius-control) border border-transparent px-1", dragging() && "shadow-raised")}
      style={[{ height: HEIGHT, transform: [{ translateY: y }] }, isCurrent() ? rowSelectedWash() : {}, dragging() ? lifted() : {}]}
    >
      <View
        testID={"music-grip-" + props.entry.id}
        accessibilityLabel={named("Reorder")}
        style={{ width: design.sized(design.height.row), height: design.sized(design.height.row), alignItems: "center", justifyContent: "center", cursor: dragging() ? "grabbing" : "grab" }}
        pan={{ y }}
        onPanStart={() => dragging.set(true)}
        onPanEnd={(event) => {
          dragging.set(false);
          const steps = Math.round(event.translation.y / ROW);
          if (steps !== 0 && !event.cancelled) {
            LayoutAnimation.configureNext(LayoutAnimation.Presets.spring);
            props.music.moveEntry(props.entry.id, steps);
          }
          void y.spring(0);
        }}
      >
        <Image src={svgUri(GRIP)} style={{ width: design.icon.medium, height: design.icon.medium, tintColor: token("muted-foreground") }} />
      </View>
      <Button
        variant="ghost"
        name={named("Play")}
        selected={isCurrent()}
        onPress={() => props.music.playPlaylist(props.index())}
        style={{ flex: 1, minWidth: 0, paddingHorizontal: 0 }}
        focusVisibleStyle={focusRing(design.focus.inset)}
      >
        <View class="flex-1 flex-row items-center gap-2 py-1">
          <Cover album={albumOf(track.id)} size={() => 36} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Body numberOfLines={1}>{titleOf(track.id)}</Body>
            <Caption numberOfLines={1}>{artistOf(track.id) + " · " + formatTime(track.durationMs)}</Caption>
          </View>
        </View>
      </Button>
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
