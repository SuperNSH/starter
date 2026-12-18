import { Canvas, Text, View, signal, token } from "nsh";
import type { JSX } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { t } from "nsh/i18n";
import { appLocale, text } from "../../store/locale";
import { Button } from "../../ui/Button";
import { SectionTitle, Title, Muted } from "../../ui/Text";
import { paintCover } from "./covers";
import { GlyphButton, PLAYLIST_ADD, PLAY_NEXT, QUEUE_ADD } from "./parts";
import { albumById, albums, formatTime, totalMinutes, trackOf, type AlbumId, type TrackId } from "./model";
import type { MusicState } from "./state";

const TILE_MIN = 150;
const GAP = 16;

export function gridColumns(width: number): [number, number] {
  const columns = Math.max(Math.floor((width + GAP) / (TILE_MIN + GAP)), 2);
  const tile = Math.max((width - GAP * (columns - 1)) / columns, 0);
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
    <View class="flex-col gap-3">
      <SectionTitle>{albumsLabel()}</SectionTitle>
      <View testID="music-grid" class="flex-row flex-wrap gap-4" onLayout={(event) => width.set(event.bounds.size.width)}>
        {albums().map((album) => (
          <AlbumTile music={props.music} id={album.id} tile={tile} />
        ))}
      </View>
    </View>
  );
}

function AlbumTile(props: { music: MusicState; id: AlbumId; tile: () => number }): JSX.Element {
  const album = albumById(props.id);
  if (album === undefined) return <View />;
  return (
    <BaseButton
      accessibilityLabel={album.title + " by " + album.artist}
      onPress={() => props.music.openAlbum.set(props.id)}
      style={{ width: props.tile(), gap: 8, padding: 4, borderRadius: 8 }}
      hoverStyle={{ backgroundColor: token("accent") }}
    >
      <Canvas
        accessibilityLabel={"Cover of " + album.title}
        style={{ width: Math.max(props.tile() - 8, 0), height: Math.max(props.tile() - 8, 0), borderRadius: 8 }}
        draw={(cx, size) => paintCover(cx, size.width, props.id)}
      />
      <View class="gap-0.5">
        <Text class="text-sm font-medium" style={{ numberOfLines: 1 }}>{album.title}</Text>
        <Text class="text-xs text-muted-foreground" style={{ numberOfLines: 1 }}>{album.artist + " · " + album.year}</Text>
      </View>
    </BaseButton>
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
        <View style={{ width: 160 }}>
          <Canvas accessibilityLabel={"Cover of " + album.title} style={{ width: 160, height: 160, borderRadius: 8 }} draw={(cx, size) => paintCover(cx, size.width, props.id)} />
        </View>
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
      <BaseButton
        accessibilityLabel={action("Play")}
        onPress={() => props.music.playAlbum(props.album, props.index)}
        style={{ flex: 1, minWidth: 0, minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 8, borderRadius: 6 }}
        hoverStyle={{ backgroundColor: token("accent") }}
      >
        <Text class="text-sm text-muted-foreground" style={{ width: 20 }}>{String(track.number)}</Text>
        <Text class="text-sm" style={{ flex: 1, numberOfLines: 1, color: isCurrent() ? token("primary") : token("foreground") }}>
          {track.title}
        </Text>
        <Text class="text-xs text-muted-foreground">{formatTime(track.durationMs)}</Text>
      </BaseButton>
      <GlyphButton glyph={() => PLAY_NEXT} name={() => action("Play next")} onPress={() => props.music.act((p) => p.playNext(props.id))} />
      <GlyphButton glyph={() => QUEUE_ADD} name={() => action("Add to queue")} onPress={() => props.music.act((p) => p.addToQueue(props.id))} />
      <GlyphButton glyph={() => PLAYLIST_ADD} name={() => action("Add to playlist")} onPress={() => props.music.addToPlaylist(props.id)} />
    </View>
  );
}
