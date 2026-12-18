import { Canvas, Text, View, token } from "nsh";
import type { JSX } from "nsh";
import { t } from "nsh/i18n";
import { appLocale, text } from "../../store/locale";
import { Button } from "../../ui/Button";
import { Label } from "../../ui/Text";
import { paintCover } from "./covers";
import { CLOSE, EmptyLine, GlyphButton, Panel, Status, contextLabel } from "./parts";
import { albumOf, artistOf, titleOf, type TrackId } from "./model";
import type { Queued } from "./player";
import type { MusicState } from "./state";

const UPCOMING = 5;

export function QueuePanel(props: { music: MusicState }): JSX.Element {
  const m = props.music;
  const queue = (): Queued[] => m.player().queue;
  const upcoming = (): TrackId[] => m.player().upcoming(UPCOMING);
  const summary = (): string => {
    appLocale();
    const n = queue().length;
    return n === 0 ? t("music.queue_empty") : t("music.queued", { n });
  };
  const nextFrom = (): string => {
    appLocale();
    return t("music.next_from", { from: contextLabel(m.player().contextName) });
  };
  const clear = text("music.clear");
  return (
    <Panel title={text("music.up_next")}>
      <View class="flex-col gap-2">
        <View class="flex-row items-center justify-between px-2 pt-1">
          <Status testID="music-queue-summary" content={summary} />
          <Button variant="ghost" size="small" name="Clear queue" disabled={queue().length === 0} onPress={() => m.act((p) => p.clearQueue())}>
            {clear()}
          </Button>
        </View>
        <If when={queue().length === 0}>
          <EmptyLine content={text("music.queue_hint")} />
        </If>
        <View testID="music-queue" class="flex-col">
          <Each of={queue()}>{(item) => <QueuedRow music={m} item={item()} />}</Each>
        </View>
        <If when={upcoming().length > 0}>
          <View class="flex-col gap-1">
            <View class="px-2 pt-2">
              <Label>{nextFrom()}</Label>
            </View>
            <View testID="music-upcoming" class="flex-col">
              {upcoming().map((track) => (
                <TrackLine track={track} />
              ))}
            </View>
          </View>
        </If>
      </View>
    </Panel>
  );
}

function QueuedRow(props: { music: MusicState; item: Queued }): JSX.Element {
  return (
    <View class="flex-row items-center gap-1">
      <View class="flex-1" style={{ minWidth: 0 }}>
        <TrackLine track={props.item.track} />
      </View>
      <GlyphButton
        glyph={() => CLOSE}
        name={() => "Remove " + titleOf(props.item.track) + " from queue"}
        onPress={() => props.music.act((p) => p.removeQueued(props.item.id))}
      />
    </View>
  );
}

function TrackLine(props: { track: TrackId }): JSX.Element {
  return (
    <View class="flex-row items-center gap-2 px-2 py-1">
      <Canvas style={{ width: 28, height: 28, borderRadius: 4 }} draw={(cx, size) => paintCover(cx, size.width, albumOf(props.track))} />
      <Text class="flex-1 text-sm" style={{ numberOfLines: 1, color: token("foreground") }}>
        {titleOf(props.track)}
      </Text>
      <Text class="text-xs text-muted-foreground" style={{ numberOfLines: 1 }}>
        {artistOf(props.track)}
      </Text>
    </View>
  );
}
