import { View, signal } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { appLocale, text } from "../../store/locale";
import { Button } from "../../ui/Button";
import { Section } from "../../ui/Layout";
import { focusRing, hoverDim, hoverWash, pressDim, rowSelectedWash } from "../../ui/State";
import { Body, Caption, Muted, RowLabel, Title } from "../../ui/Text";
import { Cover, GlyphButton, PLAYLIST_ADD, PLAY_NEXT, QUEUE_ADD } from "./parts";
import { albumById, albums, formatTime, totalMinutes, trackOf, type AlbumId, type TrackId } from "./model";
import type { MusicState } from "./state";
import * as design from "../../ui/Design";

const TILE_MIN = 150;
const GAP = 16;

export function gridColumns(width: number): [number, number] {
  const columns = Math.max(Math.floor((width + GAP) / (TILE_MIN + GAP)), 2);
  const tile = Math.max(Math.floor((width - 1 - GAP * (columns - 1)) / columns), 0);
  return [columns, tile];
}

export function LibraryPane(props: { music: MusicState }): JSX.Element {
  const music = props.music;
  return (
    <View>
      {(() => {
        const open = music.openAlbum();
        return open === null ? <Grid music={music} /> : <AlbumDetail music={music} id={open} />;
      })()}
    </View>
  );
}

function Grid(props: { music: MusicState }): JSX.Element {
  const width = signal(0);
  const tile = (): number => gridColumns(width())[1];
  const albumsLabel = text("music.albums");
  return (
    <Section title={albumsLabel()}>
      <View testID="music-grid" class="flex-row flex-wrap gap-4" onLayout={(event) => width.set(event.bounds.size.width)}>
        {albums().map((album) => (
          <AlbumTile music={props.music} id={album.id} tile={tile} />
        ))}
      </View>
    </Section>
  );
}

function AlbumTile(props: { music: MusicState; id: AlbumId; tile: () => number }): JSX.Element {
  const album = albumById(props.id);
  if (album === undefined) return <View />;
  return (
    <Button
      variant="ghost"
      name={album.title + " by " + album.artist}
      onPress={() => props.music.openAlbum.set(props.id)}
      style={{ width: props.tile(), minHeight: 0, paddingHorizontal: 0, borderRadius: design.radius.control, alignItems: "stretch" }}
      hoverStyle={[{ backgroundColor: "transparent" }, hoverDim()]}
      activeStyle={[{ backgroundColor: "transparent" }, pressDim()]}
    >
      <View class="flex-1 gap-2">
        <Cover album={props.id} size={props.tile} label={"Cover of " + album.title} />
        <View class="gap-1">
          <RowLabel numberOfLines={1}>{album.title}</RowLabel>
          <Caption numberOfLines={1}>{album.artist + " · " + album.year}</Caption>
        </View>
      </View>
    </Button>
  );
}

function AlbumDetail(props: { music: MusicState; id: AlbumId }): JSX.Element {
  const album = albumById(props.id);
  if (album === undefined) return <View />;
  const meta = (): string => {
    appLocale();
    return t("music.album_meta", {
      artist: album.artist,
      year: album.year,
      genre: album.genre,
      n: album.tracks.length,
      total: totalMinutes(album.tracks),
    });
  };
  const allAlbums = text("music.all_albums");
  const playAlbum = text("music.play_album");
  const shuffle = text("music.shuffle");
  return (
    <View class="flex-col gap-4">
      <View class="self-start">
        <Button variant="ghost" size="small" onPress={() => props.music.openAlbum.set(null)}>
          {allAlbums()}
        </Button>
      </View>
      <View class="flex-row flex-wrap gap-4 items-end">
        <Cover album={props.id} size={() => 160} label={"Cover of " + album.title} />
        <View class="flex-1 gap-2" style={{ minWidth: 200 }}>
          <Title>{album.title}</Title>
          <Muted>{meta()}</Muted>
          <View class="flex-row gap-2">
            <Button
              variant="primary"
              size="medium"
              onPress={() => {
                props.music.act((p) => p.setShuffle(false));
                props.music.playAlbum(props.id, 0);
              }}
            >
              {playAlbum()}
            </Button>
            <Button
              variant="secondary"
              size="medium"
              name="Shuffle album"
              onPress={() => {
                props.music.playAlbum(props.id, 0);
                props.music.act((p) => p.setShuffle(true));
              }}
            >
              {shuffle()}
            </Button>
          </View>
        </View>
      </View>
      <View testID="music-tracks" class="flex-col">
        {album.tracks.map((track, index) => (
          <TrackRow music={props.music} album={props.id} index={index} id={track} />
        ))}
      </View>
    </View>
  );
}

function TrackRow(props: { music: MusicState; album: AlbumId; index: number; id: TrackId }): JSX.Element {
  const track = trackOf(props.id);
  if (track === undefined) return <View />;
  const action = (verb: string): string => verb + " " + track.title;
  const isCurrent = (): boolean => props.music.current() === props.id;
  return (
    <View class="flex-row items-center gap-1 border-b border-border">
      <Button
        variant="ghost"
        name={action("Play")}
        selected={isCurrent()}
        onPress={() => props.music.playAlbum(props.album, props.index)}
        style={{ flex: 1, minWidth: 0, minHeight: design.height.bar, paddingHorizontal: 0 }}
        selectedStyle={rowSelectedWash()}
        hoverStyle={isCurrent() ? rowSelectedWash() : hoverWash()}
        focusVisibleStyle={focusRing(design.focus.inset)}
      >
        <View class="flex-1 flex-row items-center gap-3 px-2">
          <Muted style={{ width: design.icon.large }}>{String(track.number)}</Muted>
          <Body class="flex-1" numberOfLines={1}>
            {track.title}
          </Body>
          <Caption>{formatTime(track.durationMs)}</Caption>
        </View>
      </Button>
      <GlyphButton glyph={() => PLAY_NEXT} name={() => action("Play next")} onPress={() => props.music.act((p) => p.playNext(props.id))} />
      <GlyphButton glyph={() => QUEUE_ADD} name={() => action("Add to queue")} onPress={() => props.music.act((p) => p.addToQueue(props.id))} />
      <GlyphButton glyph={() => PLAYLIST_ADD} name={() => action("Add to playlist")} onPress={() => props.music.addToPlaylist(props.id)} />
    </View>
  );
}
